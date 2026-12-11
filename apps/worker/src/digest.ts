// PLAT-04: one short email a person when they have new notices. The email says
// how many and where to read them, and nothing else: no client, no record, no
// kind of notice (HIPAA: no client details in email bodies). Notices older than
// two days are marked sent without an email, so a worker that was down does not
// send a pile when it comes back.
import { sql } from "drizzle-orm";
import type { Tx } from "@tendline/db";
import type { EmailAdapter } from "@tendline/adapter-email";
import { FIELD_APP_ROLES, type StaffRole } from "@tendline/contracts";

const FRESH_HOURS = 48;

export interface DigestOptions {
  /** The agency's name, as the sender. */
  agency: string;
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
  const people = await tx.execute<{ staff_id: string; email: string; name: string; roles: StaffRole[]; ids: string[] }>(sql`
    select n.staff_id, s.email, s.name, s.roles, array_agg(n.id::text order by n.created_at) as ids
    from app.notifications n join app.staff s on s.id = n.staff_id and s.active
    where n.emailed_at is null and n.read_at is null
    group by n.staff_id, s.email, s.name, s.roles
    order by s.name`);
  let sent = 0;
  for (const p of people) {
    const count = p.ids.length;
    const fieldOnly = opts.fieldApp && p.roles.length > 0 && p.roles.every((r) => FIELD_APP_ROLES.includes(r));
    const app = (fieldOnly ? opts.fieldApp! : opts.staffApp).replace(/\/$/, "");
    await email.send({
      to: p.email,
      fromName: opts.agency,
      subject: count === 1 ? "You have a new notice in Tendline" : `You have ${count} new notices in Tendline`,
      text: [
        `Hello ${p.name.split(" ")[0]},`,
        "",
        `${count === 1 ? "There is a new notice" : `There are ${count} new notices`} for you in Tendline. Sign in to read ${count === 1 ? "it" : "them"}:`,
        "",
        `${app}/notifications`,
        "",
        "This email leaves out client details on purpose.",
      ].join("\n"),
    });
    await tx.execute(sql`update app.notifications set emailed_at = now() where id = any(${`{${p.ids.join(",")}}`}::uuid[])`);
    sent += 1;
  }
  return sent;
}
