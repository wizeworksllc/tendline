// DASH-05: an email to each person whose report schedule is due: on Monday for
// "week", on the 1st for "month", on the agency's calendar (withTenant sets its
// zone). It names the report and links to it, nothing more. A person who may no
// longer read reports gets nothing; their schedule waits.
import { sql } from "drizzle-orm";
import type { Tx } from "@tendline/db";
import type { EmailAdapter } from "@tendline/adapter-email";
import { mailLanguage, reportReady, sendMail, type MailBrand } from "@tendline/mail";
import { reportsFor, type ReportEmailEvery, type ReportName, type StaffRole } from "@tendline/contracts";

export async function sendReportEmails(tx: Tx, email: EmailAdapter, opts: { brand: MailBrand; staffApp: string }): Promise<number> {
  const due = await tx.execute<{ id: string; report: ReportName; every: ReportEmailEvery; email: string; roles: StaffRole[]; language: string | null }>(sql`
    select r.id, r.report, r.every, s.email, s.roles, p.language
    from app.report_schedules r
    join app.staff s on s.id = r.staff_id and s.active
    left join app.user_preferences p on p.staff_id = s.id
    where r.last_sent_on < date_trunc(r.every, current_date::timestamp)::date
    order by r.created_at`);
  const app = opts.staffApp.replace(/\/$/, "");
  let sent = 0;
  for (const d of due) {
    // RPT-04: a report that needs more than the dashboards, such as Reports due, goes only to roles that may open it.
    if (!reportsFor(d.roles).includes(d.report)) continue;
    // Not sent: last_sent_on stays, so the next pass tries again.
    if (!(await sendMail(email, reportReady, { report: d.report, every: d.every, link: `${app}/reports/${d.report}` }, { to: d.email, brand: opts.brand, language: mailLanguage(d.language) }))) continue;
    await tx.execute(sql`update app.report_schedules set last_sent_on = current_date where id = ${d.id}`);
    sent += 1;
  }
  return sent;
}
