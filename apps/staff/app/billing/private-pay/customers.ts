// BILL-07 (D-110): what the Customers list and one customer's page say to do
// next, and the list's order. Pure, so the test can hold made-up data.
import type { CustomerDetail, CustomerSummary } from "@tendline/contracts";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import type { ActLine } from "@/components/act-list";
import { BASE } from "@/lib/private-pay";
import { lateLine } from "./home";

export const customerPage = (id: string) => `${BASE}/customers/${id}`;
/** The customer's page with the rate dialog already open, or the page that edits its details (D-131). */
const formAt = (id: string, form: "rate" | "edit") => (form === "edit" ? `${customerPage(id)}/edit` : `${customerPage(id)}?open=${form}`);

type Setup = Pick<CustomerSummary, "id" | "name" | "active" | "hasRates" | "email">;

/** What an active customer still needs before its invoices can go out: a rate first, then an email. */
function missing(cu: Setup, lang: Lang) {
  const w = staffWords(lang).office.customers.setup;
  if (!cu.active) return [];
  return [
    ...(cu.hasRates ? [] : [{ key: "rates", label: w.rates, text: w.noRates, act: w.addRates, href: formAt(cu.id, "rate") }]),
    ...(cu.email ? [] : [{ key: "email", label: w.email, text: w.noEmail, act: w.addEmail, href: formAt(cu.id, "edit") }]),
  ];
}

/** The list's Finish setup box: one line per customer, its first missing thing. Late money stays on Private pay. */
export const setupLines = (customers: Setup[], lang: Lang): ActLine[] =>
  customers
    .flatMap((cu) => missing(cu, lang).slice(0, 1).map((line) => ({ ...line, key: `${line.key}-${cu.id}`, label: cu.name })))
    // No rates stops billing; no email only stops sending.
    .sort((a, b) => Number(b.key.startsWith("rates")) - Number(a.key.startsWith("rates")));

/** The most overdue first, then the most owed, then the most work nobody billed, then by name. */
export const byMoney = (a: CustomerSummary, b: CustomerSummary) =>
  b.daysLate - a.daysLate || b.openCents - a.openCents || (b.unbilled?.amountCents ?? 0) - (a.unbilled?.amountCents ?? 0) || a.name.localeCompare(b.name);

/** Name, contact or city holds the words typed. */
export function matchesCustomer(cu: Pick<CustomerSummary, "name" | "contactName" | "city">, q: string): boolean {
  const s = q.trim().toLowerCase();
  return !s || [cu.name, cu.contactName ?? "", cu.city ?? ""].some((x) => x.toLowerCase().includes(s));
}

/**
 * One customer's To do: late invoices, a missing rate, finished work nobody
 * billed, drafts, then a missing email. bill puts the finished sessions on a
 * draft; it is null for a reader who may not bill, who opens invoices instead.
 */
export function customerTodo(cu: CustomerDetail, bill: (() => Promise<string | null>) | null, lang: Lang): ActLine[] {
  const words = staffWords(lang).office;
  const w = words.customers.todo;
  const pay = words.privatePay;
  const home = words.billing.home.todo;
  const f = staffFormat(lang);
  const setup = bill ? missing(cu, lang) : [];
  const out: ActLine[] = [
    ...cu.invoices.filter((x) => x.overdue).map((i) => lateLine(i, bill !== null && cu.email !== null, lang)),
    ...setup.filter((x) => x.key === "rates"),
  ];
  const u = cu.unbilled;
  if (u) {
    const work = u.services.map((s) => pay.unbilled.work(s.sessions, terms(lang).service[s.service])).join(", ");
    const line = { key: "unbilled", label: pay.todo.notBilled, text: w.sessions(work, pay.unbilled.span(f.dateShort(u.firstDay), f.dateShort(u.lastDay)), u.amountCents ? f.money(u.amountCents) : null) };
    if (!cu.active) out.push({ ...line, text: `${line.text} ${w.waitForActive}` });
    else if (u.unrated) out.push({ ...line, text: `${line.text} ${pay.unbilled.noRate(u.unrated)}`, ...(bill && cu.hasRates ? { act: pay.unbilled.addRate, href: formAt(cu.id, "rate") } : {}) });
    else out.push({ ...line, ...(bill ? { act: u.draftId ? pay.unbilled.add : pay.unbilled.start, run: bill } : {}) });
  }
  for (const i of cu.invoices.filter((x) => x.status === "draft")) {
    out.push({ key: `draft-${i.id}`, label: home.draft, text: w.draft(i.memo, f.money(i.amountCents)), act: bill ? home.finish : home.openInvoice, href: `${BASE}/${i.id}` });
  }
  return [...out, ...setup.filter((x) => x.key === "email")];
}
