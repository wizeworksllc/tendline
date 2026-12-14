// PLAT-04: one short email a person when they have new notices. It says what
// happened and what to do, in the Notices page's words: one notice gets its own
// subject and a button that opens it; several get a line a kind with how many.
// Never which client (HIPAA: no client details in email bodies): no name,
// initials, date, place, service or comment, and the link carries the notice's
// own id, not the record's. Notices older than two days are marked sent without
// an email, so a worker that was down does not send a pile when it comes back.
import { sql } from "drizzle-orm";
import type { Tx } from "@tendline/db";
import type { EmailAdapter } from "@tendline/adapter-email";
import { mailLanguage, notices, sendMail, type MailBrand } from "@tendline/mail";
import { FIELD_APP_ROLES, type NotificationKind, type StaffRole } from "@tendline/contracts";

const FRESH_HOURS = 48;

export interface DigestOptions {
  /** How the agency's email looks (PLAT-10). */
  brand: MailBrand;
  /** The staff app's address for this agency: "https://app.tk.example.org". */
  staffApp: string;
  /** The consultant app's address, where a consultant reads their notices. Null sends them to the staff app. */
  fieldApp: string | null;
}

/** Sends the emails and marks the notices sent. Returns how many emails went out. */
export async function sendDigests(tx: Tx, email: EmailAdapter, opts: DigestOptions): Promise<number> {
  await tx.execute(sql`
    update app.notifications set emailed_at = now()
    where emailed_at is null and created_at < now() - make_interval(hours => ${FRESH_HOURS}::int)`);
  // Each person's own app language, or the agency's default when they chose none.
  const people = await tx.execute<{ staff_id: string; email: string; roles: StaffRole[]; language: string | null; ids: string[]; kinds: NotificationKind[]; days: (number | null)[] }>(sql`
    select n.staff_id, s.email, s.roles, p.language, array_agg(n.id::text order by n.created_at) as ids,
      array_agg(n.kind::text order by n.created_at) as kinds, array_agg((n.detail->>'days')::int order by n.created_at) as days
    from app.notifications n join app.staff s on s.id = n.staff_id and s.active
    left join app.user_preferences p on p.staff_id = s.id
    where n.emailed_at is null and n.read_at is null
    group by n.staff_id, s.email, s.name, s.roles, p.language
    order by s.name`);
  let sent = 0;
  for (const p of people) {
    const fieldOnly = opts.fieldApp && p.roles.length > 0 && p.roles.every((r) => FIELD_APP_ROLES.includes(r));
    const app = (fieldOnly ? opts.fieldApp! : opts.staffApp).replace(/\/$/, "");
    // Not sent: the notices stay unmarked, so the next run tries again (until they are two days old).
    const items = p.kinds.map((kind, i) => ({ kind, days: p.days[i] ?? null }));
    const data = { items, open: `${app}/notifications/${p.ids[0]}`, link: `${app}/notifications` };
    if (!(await sendMail(email, notices, data, { to: p.email, brand: opts.brand, language: mailLanguage(p.language) }))) continue;
    await tx.execute(sql`update app.notifications set emailed_at = now() where id = any(${`{${p.ids.join(",")}}`}::uuid[])`);
    sent += 1;
  }
  return sent;
}
