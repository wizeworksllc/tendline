// DASH-05: the monthly report as a PDF. It is made from the same reports the
// person sees on screen, read with export=pdf so the API records each read as
// an export (PLAT-03). It holds counts and totals only: no client names.
import { monthlyReportPdf, type MonthlyReportSection } from "@tendline/documents";
import { getBranding } from "@/lib/api";
import { agencyArt } from "@/lib/agency-art";
import { dollars, today } from "@/lib/format";
import { monthShort } from "@/lib/billing";
import { hours, minutesText, percent } from "@/lib/reports";
import { getWords } from "@/lib/lang";
import { getReport } from "../../data";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const BILLING_MONTHS = 6;
const ENDING_DAYS = 30;

export async function GET(_req: Request, { params }: { params: Promise<{ month: string }> }) {
  const { month } = await params;
  const { lang, t, terms, f } = await getWords();
  const w = t.office.reports.monthlyPdf;
  if (!MONTH.test(month)) return new Response(t.office.reports.pickMonth, { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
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

  const tot = hoursReport.totals;
  const referralMonth = referrals.months.find((m) => m.month === month);
  const v = verification.totals;
  const behind = billing.rows.filter((r) => r.notEntered.length).length;
  const sections: MonthlyReportSection[] = [
    {
      title: w.hoursTitle,
      note: hoursReport.monthOver ? w.hoursOver : w.hoursRunning,
      columns: [{ label: w.region }, { label: w.people, width: 50, numeric: true }, { label: w.visits, width: 50, numeric: true }, { label: w.sessions, width: 58, numeric: true }, { label: w.hours, width: 62, numeric: true }, { label: w.target, width: 62, numeric: true }, { label: w.ofTarget, width: 62, numeric: true }],
      rows: hoursReport.rows.map((r) => [r.label, String(r.people), String(r.visits), String(r.sessions), hours(r.hours), r.targetToDate === null ? "–" : hours(r.targetToDate), r.targetToDate ? percent(r.hours, r.targetToDate) : "–"]),
      total: [w.allRegions, String(tot.people), String(tot.visits), String(tot.sessions), hours(tot.hours), tot.targetToDate === null ? "–" : hours(tot.targetToDate), tot.targetToDate ? percent(tot.hours, tot.targetToDate) : "–"],
      empty: w.noVisits,
    },
    {
      title: w.verificationTitle,
      note: w.verificationNote(v.visits, percent(v.verified, v.visits), v.manual),
      columns: [{ label: w.check }, { label: w.visits, width: 70, numeric: true }],
      rows: verification.flags.slice(0, 5).map((x) => [terms.visitFlag[x.code], String(x.count)]),
      empty: w.noneFailed,
    },
    {
      title: w.referralsTitle,
      columns: [{ label: w.measure }, { label: w.thisMonth, width: 90, numeric: true }],
      rows: referralMonth
        ? [
            [w.received, String(referralMonth.received)],
            [w.onTime, String(referralMonth.onTime)],
            [w.late, String(referralMonth.late)],
            [w.waiting, String(referralMonth.waiting)],
            [w.average, referralMonth.averageMinutes === null ? "–" : minutesText(referralMonth.averageMinutes, lang)],
            [w.accepted, String(referralMonth.accepted)],
            [w.declined, String(referralMonth.declined)],
            [w.waitlisted, String(referralMonth.waitlisted)],
          ]
        : [],
      empty: w.noReferrals,
    },
    {
      title: w.crisisTitle,
      note: w.crisisNote(crisis.calls, crisis.averageMinutes === null ? null : minutesText(Math.round(crisis.averageMinutes), lang), crisis.followUps.done, crisis.followUps.open),
      columns: [{ label: w.outcome }, { label: w.calls, width: 70, numeric: true }],
      rows: crisis.outcomes.filter((o) => o.count > 0).map((o) => [terms.crisisOutcome[o.outcome], String(o.count)]),
      empty: w.noCalls,
    },
    {
      title: w.billingTitle,
      note: w.billingNote(BILLING_MONTHS, monthShort(billing.from, lang)),
      columns: [{ label: w.center }, { label: w.billed, width: 76, numeric: true }, { label: w.paid, width: 76, numeric: true }, { label: w.awaiting, width: 76, numeric: true }, { label: w.notEntered, width: 92, numeric: true }],
      rows: billing.rows.map((r) => [r.center.shortName ?? r.center.name, dollars(r.billedCents), dollars(r.paidCents), dollars(r.awaitingCents), r.notEntered.length ? r.notEntered.map((m) => monthShort(m, lang)).join(", ") : w.none]),
      total: [w.allCenters, dollars(billing.totals.billedCents), dollars(billing.totals.paidCents), dollars(billing.totals.awaitingCents), behind ? w.centers(behind) : w.none],
      empty: w.noBilling,
    },
    {
      title: w.endingTitle(ENDING_DAYS),
      note: w.asOf,
      columns: [{ label: w.standing }, { label: w.authorizations, width: 100, numeric: true }],
      rows: ending.items.length
        ? [
            [w.renewed, String(ending.items.filter((a) => a.renewed).length)],
            [w.asked, String(ending.items.filter((a) => !a.renewed && a.renewalRequestedOn).length)],
            [w.nothing, String(ending.items.filter((a) => !a.renewed && !a.renewalRequestedOn).length)],
          ]
        : [],
      total: ending.items.length ? [w.allEnding, String(ending.items.length)] : undefined,
      empty: w.noneEnding(ENDING_DAYS),
    },
  ];

  const pdf = await monthlyReportPdf({
    agency: branding?.displayName ?? w.agency,
    art: await agencyArt(branding),
    month: f.month(month),
    status: hoursReport.monthOver ? w.wholeMonth : w.toDate(f.dateShort(hoursReport.today)),
    printedOn: f.dateShort(today()),
    tiles: [
      { label: w.hoursDelivered, value: hours(tot.hours), note: tot.targetToDate ? w.ofTargetNote(percent(tot.hours, tot.targetToDate)) : w.noTarget },
      { label: w.visits, value: String(v.visits), note: w.verified(percent(v.verified, v.visits)) },
      { label: w.referralsTitle, value: String(referralMonth?.received ?? 0), note: referralMonth?.received ? w.answeredOnTime(percent(referralMonth.onTime, referralMonth.received)) : w.noneThisMonth },
      { label: w.crisisTitle, value: String(crisis.calls), note: w.followUpsOpen(crisis.followUps.open) },
    ],
    sections,
  });
  return new Response(pdf as Uint8Array<ArrayBuffer>, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${t.office.reports.csv.file.monthly}-${month}.pdf"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
