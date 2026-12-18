// Export CSV (Reports mockup): the same report the screen shows, as rows.
// Clients appear as initials only, so a saved file holds no client names.
import { REPORTS, reportsFor, type IncidentsReport, type ReportName } from "@tendline/contracts";
import { currentUser } from "@/lib/session";
import { clientInitials } from "@/lib/clients";
import { percent, toCsv } from "@/lib/reports";
import { credentialState } from "@/lib/staff";
import { zoneLabel } from "@/lib/zone";
import { getWords } from "@/lib/lang";
import type { Lang, StaffFormat, StaffWords, Terms } from "@tendline/i18n";
import { getReport, reportQuery, type ReportData } from "../../data";

type Rows = (string | number | null)[][];
const cents = (n: number | null) => (n === null ? null : (n / 100).toFixed(2));

/** What a file is built with: the clock the times are on (D-26), named in the headings so a file opened in another zone does not mislead, and the reader's words (NAV-12). */
interface Ctx {
  zone: string;
  lang: Lang;
  t: StaffWords;
  terms: Terms;
  f: StaffFormat;
}

const BUILD: { [N in ReportName]: (r: ReportData[N], c: Ctx) => { file: string; rows: Rows } } = {
  hours: (r, { zone, t, terms }) => {
    const w = t.office.reports;
    const csv = w.csv;
    const checks = (flags: readonly (keyof Terms["visitFlag"])[], verified: boolean) =>
      flags.length ? flags.map((f) => terms.visitFlag[f]).join("; ") : verified ? w.hours.verified : "";
    return r.person
      ? {
          file: `${csv.file.hours}-${r.month}-${r.person.name}`,
          rows: [
            [csv.day(zone), csv.start(zone), csv.end(zone), csv.clientOrFacility, w.hours.service, w.hours.hours, w.referrals.status, w.hours.checks],
            ...r.visits.map((v) => [v.day, v.start, v.end, clientInitials(v.client), v.service, v.hours, terms.visitStatus[v.status], checks(v.flags, v.verification === "verified")]),
            ...r.sessions.map((x) => [x.day, x.start, x.end, x.facility.name, terms.service[x.service], x.hours, terms.facilitySessionStatus.done, checks(x.flags, x.verification === "verified")]),
          ],
        }
      : {
          file: `${csv.file.hours}-${r.month}${r.region ? `-${r.region}` : ""}`,
          rows: [
            [r.region ? w.hours.person : w.hours.region, w.hours.hours, w.hours.targetSoFar, w.hours.monthTarget, w.hours.people, w.verification.visits, csv.facilitySessions, w.hours.verifiedVisits],
            ...[...r.rows, r.totals].map((x) => [x.label, x.hours, x.targetToDate, x.monthTarget, x.people, x.visits, x.sessions, x.verified]),
          ],
        };
  },
  verification: (r, { t }) => {
    const w = t.office.reports.verification;
    return {
      file: `${t.office.reports.csv.file.verification}-${r.month}`,
      rows: [
        [w.person, t.office.reports.csv.region, w.visits, w.verified, w.flagged, w.manual],
        ...r.rows.map((x) => [x.staff.name, x.staff.region, x.visits, x.verified, x.flagged, x.manual]),
        [w.allStaff, "", r.totals.visits, r.totals.verified, r.totals.flagged, r.totals.manual],
      ],
    };
  },
  referrals: (r, { zone, t, terms, f }) => {
    const w = t.office.reports.referrals;
    const csv = t.office.reports.csv;
    return r.month
      ? {
          file: `${csv.file.referrals}-${r.month}`,
          rows: [
            [csv.received(zone), w.referral, t.office.billing.center, csv.firstAnswer(zone), csv.minutes, w.onTime, w.status],
            ...r.referrals.map((x) => [
              `${x.receivedAt.day} ${x.receivedAt.time}`,
              x.initials,
              x.center,
              x.respondedAt ? `${x.respondedAt.day} ${x.respondedAt.time}` : null,
              x.minutes,
              x.onTime === null ? "" : x.onTime ? t.common.yes : t.common.no,
              terms.referralStatus[x.status],
            ]),
          ],
        }
      : {
          file: csv.file.referralsByMonth,
          rows: [
            [w.month, w.received, w.onTime, w.late, w.running, csv.averageMinutes, w.accepted, w.waitlisted, w.declined],
            ...r.months.map((m) => [f.month(m.month), m.received, m.onTime, m.late, m.waiting, m.averageMinutes, m.accepted, m.waitlisted, m.declined]),
          ],
        };
  },
  authorizations: (r, { t }) => {
    const w = t.office.reports.auth;
    const csv = t.office.reports.csv;
    return {
      file: csv.file.authorizations(r.days),
      rows: [
        [w.client, w.authorization, t.office.reports.hours.service, t.office.billing.center, "BCBA", w.ends, csv.daysLeft, csv.unitsUsed, csv.unitsAuthorized, w.renewed, w.renewal],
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
          a.renewed ? t.common.yes : t.common.no,
          a.renewalRequestedOn,
        ]),
      ],
    };
  },
  billing: (r, { t }) => {
    const w = t.office.reports.billing;
    const csv = t.office.reports.csv;
    return r.center
      ? {
          file: `${csv.file.billing}-${r.center.name}`,
          rows: [[w.month, w.billed, w.entered, w.paid, csv.paidOn, csv.note], ...r.invoices.map((i) => [i.month, cents(i.amountCents), i.enteredOn, cents(i.paidCents), i.paidOn, i.note])],
        }
      : {
          file: csv.file.billingFrom(r.from),
          rows: [
            [w.center, csv.monthsEntered, w.billed, w.paid, w.awaiting, w.short, csv.averageDays, w.notEnteredHead],
            ...r.rows.map((x) => [x.center.name, x.entered, cents(x.billedCents), cents(x.paidCents), cents(x.awaitingCents), cents(x.shortCents), x.averageDaysToPay, x.notEntered.join("; ")]),
          ],
        };
  },
  crisis: (r, { zone, t, terms }) => {
    const w = t.office.reports.crisis;
    const csv = t.office.reports.csv;
    return r.outcome
      ? {
          file: `${csv.file.crisisCalls}-${r.month}`,
          rows: [
            [csv.received(zone), w.client, w.takenBy, csv.minutes, w.outcome, w.followUp, csv.followUpDone],
            ...r.list.map((x) => [
              `${x.receivedAt.day} ${x.receivedAt.time}`,
              x.initials,
              x.takenBy,
              x.minutes,
              terms.crisisOutcome[x.outcome],
              terms.followUpKind[x.followUp],
              x.followUp === "none" ? "" : x.followUpDone ? t.common.yes : t.common.no,
            ]),
          ],
        }
      : {
          file: `${csv.file.crisisOutcomes}-${r.month}`,
          rows: [[w.outcome, csv.calls, csv.share], ...r.outcomes.map((o) => [terms.crisisOutcome[o.outcome], o.count, percent(o.count, r.calls)]), [w.allCalls, r.calls, ""]],
        };
  },
  credentials: (r, { lang, t }) => {
    const w = t.office.reports.credentials;
    const csv = t.office.reports.csv;
    return r.type
      ? {
          file: `${csv.file.credentials}-${r.type.name}`,
          rows: [[w.person, csv.title, w.state, w.expires], ...r.people.map((p) => [p.name, p.title, credentialState(p.state, lang).text, p.expiresOn])],
        }
      : {
          file: csv.file.credentials,
          rows: [[w.credential, w.requiredOf, w.current, w.expiring, w.expired, w.missing], ...r.rows.map((x) => [x.type.name, x.required, x.current, x.expiring, x.expired, x.missing])],
        };
  },
  // A family contact is written as their relationship to the client's initials, never by name.
  training: (r, { t, terms }) => {
    const w = t.office.reports.training;
    const csv = t.office.reports.csv;
    return r.course
      ? {
          file: `${csv.file.training}-${r.course.title}`,
          rows: [
            [w.person, csv.lessonsDone, csv.lessons, w.finished, w.lastLesson, w.given],
            ...r.people.map((p) => [
              p.person.kind === "staff" ? p.person.name : csv.contactOf(terms.contactRelationship[p.person.relationship], p.person.client),
              p.done,
              r.course!.lessons,
              p.completedOn,
              p.lastDoneOn,
              p.assignedOn,
            ]),
          ],
        }
      : {
          file: csv.file.training,
          rows: [[w.course, csv.lessons, w.givenTo, w.staffTitle, w.finished, w.started, w.notStarted], ...r.rows.map((x) => [x.course.title, x.lessons, x.assigned, x.staff, x.finished, x.started, x.notStarted])],
        };
  },  // RPT-04: the reports not met yet, clients by initials, then each writer's month.
  deadlines: (r, { t, terms }) => {
    const w = t.clinical.deadlines;
    return {
      file: `${w.file}-${r.month}${r.writer ? `-${r.writer.name}` : ""}`,
      rows: [
        [w.clientInitials, w.report, w.writer, w.due, w.state],
        ...r.open.map((d) => [clientInitials(d.client), d.kind.name, d.writer.name, d.dueOn, terms.reportDueState[d.state]]),
        [],
        [w.writer, w.reports, w.onTime, w.late, w.notYet, w.rate],
        ...r.byWriter.map((x) => [x.writer.name, x.due, x.onTime, x.late, x.open, percent(x.onTime, x.onTime + x.late)]),
      ],
    };
  },
  // QA-04: incidents by kind and month, then the open corrective actions, clients by initials.
  incidents: (r, { lang, t, terms }) => {
    const w = t.quality.report;
    const name = (k: IncidentsReport["rows"][number]["kind"]) => (k.name ? (lang === "es" && k.name.es) || k.name.en : terms.incidentKind[k.code!]);
    return {
      file: `${w.file}-${r.today.slice(0, 7)}`,
      rows: [
        [t.quality.incidents.colKind, ...r.months, w.total],
        ...r.rows.map((x) => [name(x.kind), ...x.counts, x.total]),
        [w.total, ...r.totals, r.totals.reduce((a, b) => a + b, 0)],
        [],
        [w.colWhat, w.incidentDay, t.quality.incidents.colKind, w.clientInitials, w.colWho, w.colDue, t.quality.incidents.colState],
        ...r.actions.map((a) => [a.what, a.occurredOn, name(a.kind), a.initials ?? "", a.assignee, a.dueOn, a.overdue ? w.overdue : w.open1]),
      ],
    };
  },
  // SUP-03: each person's month, then the log. No client is named.
  supervision: (r, { t, terms }) => {
    const w = t.clinical.supervision;
    return {
      file: `${w.file}-${r.month}`,
      rows: [
        [w.person, w.supervisor, w.delivered, w.supervised, w.minutes, w.share, w.meetings, w.state],
        ...r.rows.map((x) => [x.person.name, x.supervisor?.name ?? "", x.hours, x.minutes, x.targetMinutes, x.share, x.meetings, terms.supervisionState[x.state]]),
        [],
        [w.day, w.ledBy, w.people, w.minutes, w.kind, w.mode],
        ...r.logs.map((x) => [x.day, x.supervisor.name, x.people.map((p) => p.name).join("; "), x.minutes, terms.supervisionKind[x.kind], terms.supervisionMode[x.mode]]),
      ],
    };
  },
};

const known = (name: string): name is ReportName => (REPORTS as readonly string[]).includes(name);
/** A file name with letters, digits and dashes only. */
const safe = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function GET(request: Request, { params }: { params: Promise<{ report: string }> }) {
  const { report } = await params;
  const { lang, t, terms, f } = await getWords();
  if (!known(report) || !reportsFor((await currentUser())?.roles ?? []).includes(report)) return new Response(t.office.reports.noReport, { status: 404 });
  const query = reportQuery(report, Object.fromEntries(new URL(request.url).searchParams));
  // The API records a CSV read as an export in the audit log (PLAT-03).
  const data = await getReport(report, { ...query, export: "csv" });
  const ctx: Ctx = { zone: await zoneLabel(lang), lang, t, terms, f };
  const { file, rows } = (BUILD[report] as (r: unknown, c: Ctx) => { file: string; rows: Rows })(data, ctx);
  return new Response(toCsv(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${safe(file)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
