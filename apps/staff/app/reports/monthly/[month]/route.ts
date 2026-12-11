// DASH-05: the monthly report as a PDF. It is made from the same reports the
// person sees on screen, read with export=pdf so the API records each read as
// an export (PLAT-03). It holds counts and totals only: no client names.
import { monthlyReportPdf, type MonthlyReportSection } from "@tendline/documents";
import { getBranding } from "@/lib/api";
import { dollars, formatShortDay, today } from "@/lib/format";
import { monthLabel, monthShort } from "@/lib/billing";
import { hours, minutesText, percent } from "@/lib/reports";
import { words } from "@/lib/words";
import { staffLang } from "@/lib/lang";
import { getReport } from "../../data";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const BILLING_MONTHS = 6;
const ENDING_DAYS = 30;

export async function GET(_req: Request, { params }: { params: Promise<{ month: string }> }) {
  const { month } = await params;
  if (!MONTH.test(month)) return new Response("Choose a month from the Monthly report menu.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const lang = await staffLang();
  const read = { month, export: "pdf" };
  const [hoursReport, verification, referrals, crisis, billing, ending, branding] = await Promise.all([
    getReport("hours", read),
    getReport("verification", read),
    getReport("referrals", read),
    getReport("crisis", read),
    getReport("billing", { months: String(BILLING_MONTHS), export: "pdf" }),
    getReport("authorizations", { days: String(ENDING_DAYS), export: "pdf" }),
    getBranding(),
  ]);

  const t = hoursReport.totals;
  const referralMonth = referrals.months.find((m) => m.month === month);
  const v = verification.totals;
  const behind = billing.rows.filter((r) => r.notEntered.length).length;
  const sections: MonthlyReportSection[] = [
    {
      title: "Hours against target",
      note: hoursReport.monthOver ? "Each region's hours for the whole month, against its target." : "Each region's hours so far, against its target for the working days passed.",
      columns: [{ label: "Region" }, { label: "People", width: 50, numeric: true }, { label: "Visits", width: 50, numeric: true }, { label: "Sessions", width: 58, numeric: true }, { label: "Hours", width: 62, numeric: true }, { label: "Target", width: 62, numeric: true }, { label: "Of target", width: 62, numeric: true }],
      rows: hoursReport.rows.map((r) => [r.label, String(r.people), String(r.visits), String(r.sessions), hours(r.hours), r.targetToDate === null ? "–" : hours(r.targetToDate), r.targetToDate ? percent(r.hours, r.targetToDate) : "–"]),
      total: ["All regions", String(t.people), String(t.visits), String(t.sessions), hours(t.hours), t.targetToDate === null ? "–" : hours(t.targetToDate), t.targetToDate ? percent(t.hours, t.targetToDate) : "–"],
      empty: "No visits or sessions this month.",
    },
    {
      title: "Visit verification",
      note: `${v.visits} visits: ${percent(v.verified, v.visits)} passed every check, ${v.manual} were checked in by hand. The checks that failed most:`,
      columns: [{ label: "Check" }, { label: "Visits", width: 70, numeric: true }],
      rows: verification.flags.slice(0, 5).map((f) => [words.visitFlag[f.code], String(f.count)]),
      empty: "No visit failed a check.",
    },
    {
      title: "Referrals",
      columns: [{ label: "Measure" }, { label: "This month", width: 90, numeric: true }],
      rows: referralMonth
        ? [
            ["Received", String(referralMonth.received)],
            ["Answered on time", String(referralMonth.onTime)],
            ["Answered late, or late and not answered", String(referralMonth.late)],
            ["Waiting, not due yet", String(referralMonth.waiting)],
            ["Average time to first answer", referralMonth.averageMinutes === null ? "–" : minutesText(referralMonth.averageMinutes, lang)],
            ["Accepted", String(referralMonth.accepted)],
            ["Declined", String(referralMonth.declined)],
            ["Waitlisted", String(referralMonth.waitlisted)],
          ]
        : [],
      empty: "No referrals came in this month.",
    },
    {
      title: "Crisis calls",
      note: `${crisis.calls} calls${crisis.averageMinutes === null ? "" : `, ${minutesText(Math.round(crisis.averageMinutes), lang)} on average`}. Follow-ups: ${crisis.followUps.done} done, ${crisis.followUps.open} open.`,
      columns: [{ label: "Outcome" }, { label: "Calls", width: 70, numeric: true }],
      rows: crisis.outcomes.filter((o) => o.count > 0).map((o) => [words.crisisOutcome[o.outcome], String(o.count)]),
      empty: "No crisis calls this month.",
    },
    {
      title: "Billing by Regional Center",
      note: `The last ${BILLING_MONTHS} months, from ${monthShort(billing.from, lang)}. Not entered: ended months with approved visits still to enter in eBilling.`,
      columns: [{ label: "Regional Center" }, { label: "Billed", width: 76, numeric: true }, { label: "Paid", width: 76, numeric: true }, { label: "Awaiting", width: 76, numeric: true }, { label: "Not entered", width: 92, numeric: true }],
      rows: billing.rows.map((r) => [r.center.shortName ?? r.center.name, dollars(r.billedCents), dollars(r.paidCents), dollars(r.awaitingCents), r.notEntered.length ? r.notEntered.map((m) => monthShort(m, lang)).join(", ") : "None"]),
      total: ["All centers", dollars(billing.totals.billedCents), dollars(billing.totals.paidCents), dollars(billing.totals.awaitingCents), behind ? `${behind} ${behind === 1 ? "center" : "centers"}` : "None"],
      empty: "No Regional Center billing in these months.",
    },
    {
      title: `Authorizations ending in the next ${ENDING_DAYS} days`,
      note: "As of the day printed.",
      columns: [{ label: "Where they stand" }, { label: "Authorizations", width: 100, numeric: true }],
      rows: ending.items.length
        ? [
            ["Renewed: a later authorization is on file", String(ending.items.filter((a) => a.renewed).length)],
            ["Renewal asked for, not on file yet", String(ending.items.filter((a) => !a.renewed && a.renewalRequestedOn).length)],
            ["Nothing done yet", String(ending.items.filter((a) => !a.renewed && !a.renewalRequestedOn).length)],
          ]
        : [],
      total: ending.items.length ? ["All ending", String(ending.items.length)] : undefined,
      empty: `No authorization ends in the next ${ENDING_DAYS} days.`,
    },
  ];

  const pdf = await monthlyReportPdf({
    agency: branding?.displayName ?? "Agency",
    month: monthLabel(month),
    status: hoursReport.monthOver ? "Whole month" : `Month to date, through ${formatShortDay(hoursReport.today)}`,
    printedOn: formatShortDay(today()),
    tiles: [
      { label: "Hours delivered", value: hours(t.hours), note: t.targetToDate ? `${percent(t.hours, t.targetToDate)} of target` : "No target set" },
      { label: "Visits", value: String(v.visits), note: `${percent(v.verified, v.visits)} verified` },
      { label: "Referrals", value: String(referralMonth?.received ?? 0), note: referralMonth?.received ? `${percent(referralMonth.onTime, referralMonth.received)} answered on time` : "None this month" },
      { label: "Crisis calls", value: String(crisis.calls), note: `${crisis.followUps.open} follow-ups open` },
    ],
    sections,
  });
  return new Response(pdf as Uint8Array<ArrayBuffer>, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="monthly-report-${month}.pdf"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
