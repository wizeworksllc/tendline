// REL-19 (D-116): the morning after a release reaches production, the people
// who run the office get one email with its changes. Dev and staging never send
// it. The emails wait for the day: a release goes out at night (REL-06), and one
// taken back before morning is never announced.
import { sql } from "drizzle-orm";
import type { Tx } from "@tendline/db";
import type { EmailAdapter } from "@tendline/adapter-email";
import { mailLanguage, releaseOut, sendMail, type MailBrand } from "@tendline/mail";
import { RELEASE_EMAIL_ROLES, type Release, type StaffRole } from "@tendline/contracts";
import { compareVersions, whatsNew } from "@tendline/releases";

const FROM_HOUR = 7;
const TO_HOUR = 17;
/** A release cut longer ago is not news: the first production deploy does not mail the ones before it. */
const FRESH_DAYS = 30;

/** The releases this place may email about. Only production has any; an environment nobody named has none. */
export const releasesToEmail = (environment: string | undefined, released: Release[]): Release[] => (environment === "prod" ? released : []);

export interface ReleaseEmailOptions {
  brand: MailBrand;
  staffApp: string;
  /** Newest first, from releasesToEmail. */
  releases: Release[];
  now: Date;
}

/** Sends each person the releases they have not read or been emailed about. Returns how many emails went out. */
export async function sendReleaseEmails(tx: Tx, email: EmailAdapter, opts: ReleaseEmailOptions): Promise<number> {
  if (!opts.releases.length) return 0;
  const at = opts.now.toISOString();
  // The agency's own clock (withTenant sets its zone).
  const [clock] = await tx.execute<{ hour: number; fresh: string }>(sql`
    select extract(hour from ${at}::timestamptz)::int as hour, ((${at}::timestamptz)::date - ${FRESH_DAYS}::int)::text as fresh`);
  if (clock!.hour < FROM_HOUR || clock!.hour >= TO_HOUR) return 0;
  const fresh = opts.releases.filter((r) => r.date >= clock!.fresh);
  if (!fresh.length) return 0;
  const people = await tx.execute<{ id: string; email: string; roles: StaffRole[]; since: string; language: string | null; read: string | null; emailed: string | null }>(sql`
    select s.id, s.email, s.roles, s.created_at::date::text as since, p.language, p.read_release_staff as read, p.emailed_release as emailed
    from app.staff s left join app.user_preferences p on p.staff_id = s.id
    where s.active and s.roles && ${`{${RELEASE_EMAIL_ROLES.join(",")}}`}::text[]
    order by s.name`);
  const link = `${opts.staffApp.replace(/\/$/, "")}/whats-new`;
  let sent = 0;
  for (const p of people) {
    const known = p.read && p.emailed ? (compareVersions(p.read, p.emailed) > 0 ? p.read : p.emailed) : (p.read ?? p.emailed);
    const news = whatsNew(fresh, { app: "staff", roles: p.roles, read: known, since: p.since }).filter((r) => r.unread);
    if (!news.length) continue;
    const items = news.flatMap((r) => r.items);
    const data = { forYou: items.filter((i) => i.forYou).map((i) => i.words), others: items.filter((i) => !i.forYou).map((i) => i.words), link };
    // Not sent: nothing is marked, so the next pass tries again.
    if (!(await sendMail(email, releaseOut, data, { to: p.email, brand: opts.brand, language: mailLanguage(p.language) }))) continue;
    await tx.execute(sql`
      insert into app.user_preferences (staff_id, emailed_release) values (${p.id}, ${news[0]!.version})
      on conflict (tenant_id, staff_id) do update set emailed_release = excluded.emailed_release, updated_at = now()`);
    sent += 1;
  }
  return sent;
}
