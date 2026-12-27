// BILL-05, BILL-06 (D-107): what the Billing home lists in To do, and the
// numbers in its money strip. Pure, so the test can hold made-up data.
import type { BillingHome, PayrollOverview, PrivatePayOverview } from "@tendline/contracts";
import { staffFormat, staffWords, type Lang } from "@tendline/i18n";
import type { ActLine } from "@/components/act-list";
import { monthShort } from "@/lib/billing";
import { hasEnded, hoursText, periodLabel } from "@/lib/payroll";
import { invoiceName } from "@/lib/private-pay";

const centerName = (c: { name: string; shortName: string | null }) => c.shortName ?? c.name;

/** The worksheet for a center's month: the current month has no query. */
export const sheetHref = (centerId: string, month: string, today: string) =>
  `/billing/${centerId}${month === today.slice(0, 7) ? "" : `?month=${month}`}`;

/**
 * The jobs in the order they come due: each ended month still to enter, the
 * held visits, overdue private-pay invoices, pay periods ready to export (only
 * when the reader may export payroll), then drafts to issue.
 */
export function todoLines(
  home: BillingHome,
  pay: PrivatePayOverview | null,
  payroll: PayrollOverview | null,
  may: { settings: boolean },
  lang: Lang,
): ActLine[] {
  const w = staffWords(lang).office.billing.home.todo;
  const f = staffFormat(lang);
  const out: ActLine[] = [];
  for (const m of home.toEnter) {
    const label = w.month(centerName(m.center), monthShort(m.month, lang));
    // A center with no sample invoice is set up first, by someone who may change settings; Billing opens the worksheet, which says what is missing.
    const sample = !m.center.layoutChecked;
    out.push({
      key: `enter-${m.center.id}-${m.month}`,
      label,
      text: sample ? w.sample(f.money(m.amountCents)) : w.enter(m.lines, f.money(m.amountCents)),
      act: sample && may.settings ? w.setUp : w.open,
      href: sample && may.settings ? `/regional-centers/${m.center.id}?open=layout` : sheetHref(m.center.id, m.month, home.today),
    });
  }
  if (home.held.length) {
    const earlier = home.held.filter((h) => h.day < `${home.today.slice(0, 7)}-01`).length;
    out.push({ key: "held", label: w.held, text: w.heldText(home.held.length, earlier), act: w.see, href: "/billing?held=all#held" });
  }
  for (const i of pay?.invoices.filter((x) => x.overdue) ?? []) {
    out.push({
      key: `overdue-${i.id}`,
      label: invoiceName(i, lang),
      text: w.overdueText(i.customer.name, f.money(i.owedCents), f.dateShort(i.dueOn!)),
      act: w.openInvoice,
      href: `/billing/private-pay/${i.id}`,
    });
  }
  for (const p of payroll?.periods.filter((x) => x.status === "open" && hasEnded(x, payroll.today)) ?? []) {
    out.push({
      key: `payroll-${p.id}`,
      label: staffWords(lang).office.billing.home.payroll,
      text: w.payrollText(periodLabel(p, lang), p.staff, hoursText(p.hours)),
      act: w.export,
      href: `/billing/payroll/${p.id}`,
    });
  }
  for (const i of pay?.invoices.filter((x) => x.status === "draft") ?? []) {
    out.push({ key: `draft-${i.id}`, label: w.draft, text: w.draftText(i.customer.name, f.money(i.amountCents)), act: w.finish, href: `/billing/private-pay/${i.id}` });
  }
  return out;
}

/** What waits on the Regional Centers: one entered month names itself; more are counted. */
export function waitingText(home: BillingHome, lang: Lang): { cents: number; text: string } {
  const w = staffWords(lang).office.billing.home;
  const f = staffFormat(lang);
  const cents = home.waiting.reduce((s, x) => s + x.amountCents, 0);
  const one = home.waiting.length === 1 ? home.waiting[0]! : null;
  const text = one
    ? w.waitingOne(centerName(one.center), monthShort(one.month, lang), f.dateShort(one.enteredOn))
    : home.waiting.length
      ? w.waitingMany(home.waiting.length)
      : w.waitingNone;
  return { cents, text };
}

/**
 * BILL-06, BILL-07, D-159: the invoices somebody paid too little on, for the pill: a Regional Center's month, or a
 * private-pay invoice with a part still owed. id: what makes it new again, so another payment shows it once more.
 */
export function paidShort(home: Pick<BillingHome, "months" | "today">, pay: Pick<PrivatePayOverview, "invoices">, lang: Lang): { id: string; title: string; text: string; href: string }[] {
  const w = staffWords(lang).office.billing.home;
  const f = staffFormat(lang);
  return [
    ...home.months.flatMap((m) =>
      m.centers.flatMap((c) => {
        const left = c.invoice?.paidCents != null ? c.invoice.amountCents - c.invoice.paidCents : 0;
        return left > 0 ? [{ id: `${c.invoice!.id}:${left}`, title: w.todo.month(centerName(c.center), monthShort(m.month, lang)), text: w.short.text(f.money(left), f.money(c.invoice!.amountCents)), href: sheetHref(c.center.id, m.month, home.today) }] : [];
      }),
    ),
    ...pay.invoices
      .filter((i) => i.paidCents !== null && i.owedCents > 0)
      .map((i) => ({ id: `${i.id}:${i.owedCents}`, title: `${invoiceName(i, lang)}, ${i.customer.name}`, text: w.short.text(f.money(i.owedCents), f.money(i.amountCents)), href: `/billing/private-pay/${i.id}` })),
  ];
}
