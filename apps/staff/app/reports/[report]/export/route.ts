// Export CSV (Reports mockup): the same report the screen shows, as rows.
// Clients appear as initials only, so a saved file holds no client names.
import { REPORTS, type ReportName } from "@tendline/contracts";
import { monthLabel } from "@/lib/billing";
import { clientInitials } from "@/lib/clients";
import { percent, toCsv } from "@/lib/reports";
import { credentialState } from "@/lib/staff";
import { words } from "@/lib/words";
import { zoneLabel } from "@/lib/zone";
import { staffLang } from "@/lib/lang";
import type { Lang } from "@tendline/i18n";
import { getReport, reportQuery, type ReportData } from "../../data";

type Rows = (string | number | null)[][];
const cents = (n: number | null) => (n === null ? null : (n / 100).toFixed(2));

/** zone: the clock the times are on, named in the headings (D-26), so a file opened in another zone does not mislead. lang: the reader's language (NAV-12). */
const BUILD: { [N in ReportName]: (r: ReportData[N], zone: string, lang: Lang) => { file: string; rows: Rows } } = {
  hours: (r, zone) =>
    r.person
      ? {
          file: `hours-${r.month}-${r.person.name}`,
          rows: [
            [`Day (${zone})`, `Start (${zone})`, `End (${zone})`, "Client or facility", "Service", "Hours", "Status", "Checks"],
            ...r.visits.map((v) => [v.day, v.start, v.end, clientInitials(v.client), v.service, v.hours, words.visitStatus[v.status], v.flags.length ? v.flags.map((f) => words.visitFlag[f]).join("; ") : v.verification === "verified" ? "Verified" : ""]),
            ...r.sessions.map((x) => [x.day, x.start, x.end, x.facility.name, words.service[x.service], x.hours, words.facilitySessionStatus.done, x.flags.length ? x.flags.map((f) => words.visitFlag[f]).join("; ") : x.verification === "verified" ? "Verified" : ""]),
          ],
        }
      : {
          file: `hours-${r.month}${r.region ? `-${r.region}` : ""}`,
          rows: [
            [r.region ? "Person" : "Region", "Hours", "Target so far", "Month target", "People", "Visits", "Facility sessions", "Verified visits"],
            ...[...r.rows, r.totals].map((x) => [x.label, x.hours, x.targetToDate, x.monthTarget, x.people, x.visits, x.sessions, x.verified]),
          ],
        },
  verification: (r) => ({
    file: `verification-${r.month}`,
    rows: [
      ["Person", "Region", "Visits", "Verified", "Flagged", "Checked in by hand"],
      ...r.rows.map((x) => [x.staff.name, x.staff.region, x.visits, x.verified, x.flagged, x.manual]),
      ["All staff", "", r.totals.visits, r.totals.verified, r.totals.flagged, r.totals.manual],
    ],
  }),
  referrals: (r, zone) =>
    r.month
      ? {
          file: `referrals-${r.month}`,
          rows: [
            [`Received (${zone})`, "Referral", "Regional Center", `First answer (${zone})`, "Minutes", "On time", "Status"],
            ...r.referrals.map((x) => [
              `${x.receivedAt.day} ${x.receivedAt.time}`,
              x.initials,
              x.center,
              x.respondedAt ? `${x.respondedAt.day} ${x.respondedAt.time}` : null,
              x.minutes,
              x.onTime === null ? "" : x.onTime ? "Yes" : "No",
              words.referralStatus[x.status],
            ]),
          ],
        }
      : {
          file: "referrals-by-month",
          rows: [
            ["Month", "Received", "On time", "Late", "Clock running", "Average minutes", "Accepted", "Waitlisted", "Declined"],
            ...r.months.map((m) => [monthLabel(m.month), m.received, m.onTime, m.late, m.waiting, m.averageMinutes, m.accepted, m.waitlisted, m.declined]),
          ],
        },
  authorizations: (r) => ({
    file: `authorizations-ending-${r.days}-days`,
    rows: [
      ["Client", "Authorization", "Service", "Regional Center", "BCBA", "Ends", "Days left", "Units used", "Units authorized", "New authorization on file", "Renewal asked for"],
      ...r.items.map((a) => [
        clientInitials(a.client),
        a.number,
        a.service,
        a.center.shortName ?? a.center.name,
        a.bcba?.name ?? "",
        a.endDate,
        a.daysLeft,
        a.unitsUsed,
        a.unitsAuthorized,
        a.renewed ? "Yes" : "No",
        a.renewalRequestedOn,
      ]),
    ],
  }),
  billing: (r) =>
    r.center
      ? {
          file: `billing-${r.center.name}`,
          rows: [["Month", "Billed", "Entered", "Paid", "Paid on", "Note"], ...r.invoices.map((i) => [i.month, cents(i.amountCents), i.enteredOn, cents(i.paidCents), i.paidOn, i.note])],
        }
      : {
          file: `billing-from-${r.from}`,
          rows: [
            ["Regional Center", "Months entered", "Billed", "Paid", "Awaiting", "Short", "Average days to pay", "Months not entered"],
            ...r.rows.map((x) => [x.center.name, x.entered, cents(x.billedCents), cents(x.paidCents), cents(x.awaitingCents), cents(x.shortCents), x.averageDaysToPay, x.notEntered.join("; ")]),
          ],
        },
  crisis: (r, zone) =>
    r.outcome
      ? {
          file: `crisis-calls-${r.month}`,
          rows: [
            [`Received (${zone})`, "Client", "Taken by", "Minutes", "Outcome", "Follow-up", "Follow-up done"],
            ...r.list.map((x) => [
              `${x.receivedAt.day} ${x.receivedAt.time}`,
              x.initials,
              x.takenBy,
              x.minutes,
              words.crisisOutcome[x.outcome],
              words.followUpKind[x.followUp],
              x.followUp === "none" ? "" : x.followUpDone ? "Yes" : "No",
            ]),
          ],
        }
      : {
          file: `crisis-outcomes-${r.month}`,
          rows: [["Outcome", "Calls", "Share"], ...r.outcomes.map((o) => [words.crisisOutcome[o.outcome], o.count, percent(o.count, r.calls)]), ["All calls", r.calls, ""]],
        },
  credentials: (r, _zone, lang) =>
    r.type
      ? {
          file: `credentials-${r.type.name}`,
          rows: [["Person", "Title", "State", "Expires"], ...r.people.map((p) => [p.name, p.title, credentialState(p.state, null, lang).text, p.expiresOn])],
        }
      : {
          file: "credentials",
          rows: [["Credential", "Required of", "Current", "Expiring", "Expired", "Missing"], ...r.rows.map((x) => [x.type.name, x.required, x.current, x.expiring, x.expired, x.missing])],
        },
  // A family contact is written as their relationship to the client's initials, never by name.
  training: (r) =>
    r.course
      ? {
          file: `training-${r.course.title}`,
          rows: [
            ["Person", "Lessons done", "Lessons", "Finished", "Last lesson", "Given"],
            ...r.people.map((p) => [
              p.person.kind === "staff" ? p.person.name : `${words.contactRelationship[p.person.relationship]} of ${p.person.client}`,
              p.done,
              r.course!.lessons,
              p.completedOn,
              p.lastDoneOn,
              p.assignedOn,
            ]),
          ],
        }
      : {
          file: "training",
          rows: [["Course", "Lessons", "Given to", "Staff", "Finished", "Started", "Not started"], ...r.rows.map((x) => [x.course.title, x.lessons, x.assigned, x.staff, x.finished, x.started, x.notStarted])],
        },
};

const known = (name: string): name is ReportName => (REPORTS as readonly string[]).includes(name);
/** A file name with letters, digits and dashes only. */
const safe = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function GET(request: Request, { params }: { params: Promise<{ report: string }> }) {
  const { report } = await params;
  if (!known(report)) return new Response("No report with that name", { status: 404 });
  const query = reportQuery(report, Object.fromEntries(new URL(request.url).searchParams));
  // The API records a CSV read as an export in the audit log (PLAT-03).
  const data = await getReport(report, { ...query, export: "csv" });
  const lang = await staffLang();
  const { file, rows } = (BUILD[report] as (r: unknown, zone: string, lang: Lang) => { file: string; rows: Rows })(data, await zoneLabel(lang), lang);
  return new Response(toCsv(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${safe(file)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
