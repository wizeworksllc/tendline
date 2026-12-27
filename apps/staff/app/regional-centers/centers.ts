// PLAT-07 (D-114): what the list of Regional Centers and one center say to do
// next, the badge beside a name and where a month stands. Pure, so the test can
// hold made-up data.
import type { BillingCenterMonth, CenterAuthorizationView, CenterPage, CenterTab, CenterWork, CenterWorkList, RegionalCenter, ServiceGap } from "@tendline/contracts";
import { listPageWords, LOCALES, staffFormat, staffWords, type Lang } from "@tendline/i18n";
import type { ActLine } from "@/components/act-list";
import type { Tone } from "@/components/state-label";
import { centerState, monthShort } from "@/lib/billing";

export const centerPage = (id: string) => `/regional-centers/${id}`;
/** D-161: a tab's own address. */
export const centerTab = (id: string, tab: CenterTab) => (tab === "overview" ? centerPage(id) : `${centerPage(id)}/${tab}`);
export const centerAuthorizations = (id: string, view: CenterAuthorizationView) => `${centerTab(id, "authorizations")}${view === "all" ? "" : `?view=${view}`}`;
/** The word in the address that opens the layout check on a center's page. */
export const OPEN = { layout: "layout" } as const;
/** D-152: the addresses of the forms and records under the center's page. */
export const centerForm = {
  contacts: (id: string) => `${centerPage(id)}/contacts`,
  newService: (id: string) => `${centerPage(id)}/services/new`,
  /** The side panel of one service, and its form. */
  service: (id: string, serviceId: string) => `${centerPage(id)}/services/${serviceId}`,
  editService: (id: string, serviceId: string) => `${centerPage(id)}/services/${serviceId}/edit`,
};

export const shortOf = (c: Pick<RegionalCenter, "name" | "shortName">) => c.shortName ?? c.name;

/** "BRC, for Fresno, Kings and Tulare counties", or as much of it as is known. */
export function whereLine(c: Pick<RegionalCenter, "shortName" | "counties">, lang: Lang): string {
  const list = new Intl.ListFormat(LOCALES[lang], { style: "long", type: "conjunction" }).format(c.counties);
  const where = c.counties.length ? staffWords(lang).office.centers.counties(list, c.counties.length === 1) : null;
  return [c.shortName, where].filter(Boolean).join(", ");
}

/** Under a name in the list: "BRC · Fresno, Kings, 2 more". */
export function briefWhere(c: Pick<RegionalCenter, "shortName" | "counties">, lang: Lang): string {
  const shown = c.counties.length > 3 ? staffWords(lang).office.centers.andMore(c.counties.slice(0, 2).join(", "), c.counties.length - 2) : c.counties.join(", ");
  return [c.shortName, shown].filter(Boolean).join(" · ");
}

type Setup = Pick<CenterWork, "id" | "name" | "shortName" | "active" | "serviceCount" | "gaps" | "layoutCheckedOn" | "sirPhone" | "sirFax" | "sirFormUrl">;
type Need = keyof ReturnType<typeof staffWords>["office"]["centers"]["badge"];

interface Missing {
  need: Need;
  /** What holds money back comes first: visits that wait, then a month that waits. */
  rank: number;
  key: string;
  text: string;
  act: string;
  /** Where its button goes: a form, or the layout check on the center's page. */
  href: string;
}

const noRateText = (g: ServiceGap, lang: Lang) => {
  const w = staffWords(lang).office.centers.todo;
  if (!g.visits) return w.noRate(g.service.name);
  return g.rated ? w.lateRate(g.service.name, g.visits) : w.noRateVisits(g.service.name, g.visits);
};

/** What a center in use still needs. `waiting`: the ended month with lines to enter, when there is one. */
function missingAt(c: Setup, waiting: string | null, lang: Lang): Missing[] {
  if (!c.active) return [];
  const w = staffWords(lang).office.centers.todo;
  const out: Missing[] = c.gaps.map((g) => {
    const href = centerForm.editService(c.id, g.service.id);
    const key = `${g.needs}-${g.service.id}`;
    return g.needs === "rate"
      ? { need: "rate", rank: g.visits ? 0 : 3, key, text: noRateText(g, lang), act: w.addRate, href }
      : { need: "kind", rank: 2, key, text: w.noKind(g.service.name), act: w.setKind, href };
  });
  if (c.layoutCheckedOn === null) {
    out.push({ need: "layout", rank: waiting ? 1 : 4, key: "layout", text: waiting ? w.layoutBefore(monthShort(waiting, lang)) : w.layout, act: w.checkLayout, href: `${centerPage(c.id)}?open=${OPEN.layout}` });
  }
  if (!c.serviceCount) out.push({ need: "service", rank: 5, key: "service", text: w.noService, act: w.addService, href: centerForm.newService(c.id) });
  if (!c.sirPhone && !c.sirFax && !c.sirFormUrl) out.push({ need: "contact", rank: 6, key: "contact", text: w.contact, act: w.addContact, href: centerForm.contacts(c.id) });
  return out.sort((a, b) => a.rank - b.rank);
}

const toEnter = (m: BillingCenterMonth | null) => m !== null && m.state === "ready" && m.lines > 0 && !m.invoice;

/** The list's To do: every center's needs, what holds money back first. */
export function listTodo({ items, lastMonth }: CenterWorkList, may: { settings: boolean }, lang: Lang): ActLine[] {
  return items
    .flatMap((c) => missingAt(c, toEnter(c.last) ? lastMonth : null, lang).map((m) => ({ c, m })))
    .sort((a, b) => a.m.rank - b.m.rank)
    .map(({ c, m }) => ({
      key: `${c.id}-${m.key}`,
      label: shortOf(c),
      text: m.text,
      ...(may.settings ? { act: m.act, href: m.href } : {}),
    }));
}

/** One center's To do: its needs, authorizations nobody asked to renew, and the held visits of the months still to enter. */
export function centerTodo(c: CenterPage, may: { settings: boolean }, lang: Lang): ActLine[] {
  const w = staffWords(lang).office.centers;
  const f = staffFormat(lang);
  const [, ...past] = c.months;
  const waiting = past.find(toEnter)?.month ?? null;
  const out: ActLine[] = missingAt(c, waiting, lang).map((m) => ({
    key: m.key,
    // Its button says "Check layout" already.
    label: m.need === "layout" ? w.layout : w.badge[m.need],
    text: m.text,
    ...(may.settings ? { act: m.act, href: m.href } : {}),
  }));
  const ask = c.ending.filter((e) => !e.asked);
  if (ask.length) {
    out.push({ key: `ending-${ask.length}`, label: staffWords(lang).office.records.center.endSoon(ask.length), text: w.todo.ending(ask.length, f.dateShort(ask.at(-1)!.endDate)), act: ask.length === 1 ? listPageWords(lang).pill.showIt : listPageWords(lang).pill.showThem, href: centerAuthorizations(c.id, "ending") });
  }
  for (const m of [...c.months].reverse()) {
    if (!m.held || m.invoice) continue;
    const month = m.month === c.today.slice(0, 7) ? "" : `&month=${m.month}`;
    out.push({ key: `held-${m.month}`, label: w.todo.held, text: w.todo.heldText(m.held, monthShort(m.month, lang)), act: w.todo.seeVisits, href: `/billing/${c.id}?view=held${month}` });
  }
  return out;
}

/** The one badge beside a name in the list: what holds money back first. A missing contact is in To do only. */
export function centerBadge(c: CenterWork, lastMonth: string, lang: Lang): { text: string; tone: Tone } | null {
  const [first] = missingAt(c, toEnter(c.last) ? lastMonth : null, lang).filter((m) => m.need !== "contact");
  return first ? { text: staffWords(lang).office.centers.badge[first.need], tone: "warning" } : null;
}

/** Where a month stands, in plain words: "Entered Dec 4", "Nothing billable". The badge beside the name says when its layout is not checked. */
export function monthText(m: BillingCenterMonth, lang: Lang): string {
  if (toEnter(m)) return staffWords(lang).office.centers.notEntered;
  const s = centerState(m, lang);
  return s.note ? `${s.text} ${s.note}` : s.text;
}

/** What the month comes to: what was entered, or the worksheet as it is now. */
export const monthCents = (m: BillingCenterMonth) => m.invoice?.amountCents ?? m.amountCents;
