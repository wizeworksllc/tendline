// VISIT-17 (D-111): one list from the two records that already exist: the places
// (facilities) and the customers billed directly (private pay). A place whose
// bills go to a customer shows once, as the place. Also what the list and one
// partner say to do next. Pure, so the test can hold made-up data.
import type { CenterAuthorizationView, CustomerSummary, FacilitySession, PartnerDetail, PartnerTab, PartnerKind, PartnerPlace, SessionToFix } from "@tendline/contracts";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import type { ActLine } from "@/components/act-list";
import type { Tone } from "@/components/state-label";
import { BASE } from "@/lib/private-pay";

export type Partner = { place: PartnerPlace; customer: null } | { place: null; customer: CustomerSummary };

export const partnerPage = (id: string) => `/community-partners/${id}`;
/** D-161: a tab's own address. */
export const partnerTab = (id: string, tab: PartnerTab) => (tab === "overview" ? partnerPage(id) : `${partnerPage(id)}/${tab}`);
export const partnerAuthorizations = (id: string, view: CenterAuthorizationView) => `${partnerTab(id, "authorizations")}${view === "all" ? "" : `?view=${view}`}`;
/** D-179: the addresses of a partner's services: Add, the side panel of one, and its form. */
export const partnerForm = {
  newService: (id: string) => `${partnerPage(id)}/services/new`,
  service: (id: string, serviceId: string) => `${partnerPage(id)}/services/${serviceId}`,
  editService: (id: string, serviceId: string) => `${partnerPage(id)}/services/${serviceId}/edit`,
};
/** The key of a session's line in To do. */
export const fixForm = (sessionId: string) => `fix-${sessionId}`;
/** D-131: a session's form pages, ids only: Change for one booked, Fix for one whose day has passed. */
export const sessionForm = (facilityId: string, sessionId: string, job: "edit" | "fix") => `${partnerPage(facilityId)}/sessions/${sessionId}/${job}`;

/** D-131: the line under a session form's title naming the session: who, what, the day and the time. */
export function sessionLine(s: FacilitySession, lang: Lang) {
  const f = staffFormat(lang);
  return staffWords(lang).office.partners.fixing.about(s.staff.name, terms(lang).service[s.service], f.shortDay(s.scheduledStart.day), f.clockRange(s.scheduledStart.time, s.scheduledEnd.time));
}

const byName = (a: { active: boolean; name: string }, b: { active: boolean; name: string }) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name);

/** The places, then the customers with no place of their own; in each, active ones first, by name. */
export function partnersOf(places: PartnerPlace[], customers: CustomerSummary[]): Partner[] {
  const placed = new Set(places.map((p) => p.customer?.id));
  return [
    ...[...places].sort(byName).map((place): Partner => ({ place, customer: null })),
    ...customers.filter((c) => !placed.has(c.id)).sort(byName).map((customer): Partner => ({ place: null, customer })),
  ];
}

/** Private pay is everyone billed directly: a customer, or a place linked to one. */
export const inKind = (p: Partner, kind: PartnerKind): boolean =>
  kind === "private_pay" ? p.customer !== null || p.place.customer !== null : p.place?.type === kind;

export const partnerId = (p: Partner) => (p.place ?? p.customer).id;
/** What the list's search reads: the name, the city and the assigned staff. */
export const partnerText = (p: Partner) => [(p.place ?? p.customer).name, (p.place ?? p.customer).city, ...(p.place?.assigned ?? [])].filter(Boolean).join(" ");

/** Finished work at a place with nobody to bill: it shows on no Billing page. */
export const noPayer = (p: Pick<PartnerPlace, "unbilled" | "customer">) => p.unbilled > 0 && p.customer === null;
const noMap = (p: Pick<PartnerPlace, "active" | "mapped">) => p.active && !p.mapped;

/** The one badge beside a place's name: what loses pay first, then money, then a check. */
export function partnerBadge(p: PartnerPlace, lang: Lang): { text: string; tone: Tone } | null {
  const w = staffWords(lang).office.partners;
  if (!p.active) return { text: staffWords(lang).settings.facilities.inactive, tone: "muted" };
  const fix = p.schedule?.toFix[0];
  if (fix) return { text: fix.status === "in_progress" ? w.noCheckOut : w.noCheckIn, tone: "warning" };
  if (noPayer(p)) return { text: w.noPayer, tone: "warning" };
  return noMap(p) ? { text: w.noMap, tone: "warning" } : null;
}

/** What the reader may do: change places and sessions (settings), bill customers. */
export interface MayDo {
  settings: boolean;
  billing: boolean;
}

function fixLine(p: PartnerPlace, s: SessionToFix, may: MayDo, lang: Lang): ActLine {
  const w = staffWords(lang).office.partners;
  const open = s.status === "in_progress";
  const said = open ? w.todo.noCheckOut : w.todo.noCheckIn;
  return {
    key: fixForm(s.id),
    label: open ? w.noCheckOut : w.noCheckIn,
    text: said(s.staff.name, terms(lang).service[s.service], staffFormat(lang).dateShort(s.scheduledStart.day)),
    ...(may.settings ? { act: w.todo.fixSession, href: sessionForm(p.id, s.id, "fix") } : {}),
  };
}

function payerLine(p: PartnerPlace, may: MayDo, lang: Lang): ActLine[] {
  const w = staffWords(lang).office.partners;
  if (!noPayer(p)) return [];
  // Billing alone can't change a place, but adding a customer for it links the two (D-110).
  const href = may.settings ? `${partnerPage(p.id)}?open=payer` : may.billing ? `${BASE}/customers` : null;
  return [{ key: `payer-${p.id}`, label: w.noPayer, text: w.todo.payer(p.unbilled), ...(href ? { act: w.todo.addPayer, href } : {}) }];
}

function mapLine(p: PartnerPlace, may: MayDo, lang: Lang): ActLine[] {
  const w = staffWords(lang).office.partners;
  if (!noMap(p)) return [];
  return [{ key: `map-${p.id}`, label: w.noMap, text: w.todo.map, ...(may.settings ? { act: w.todo.fixAddress, href: `${partnerPage(p.id)}/edit` } : {}) }];
}

const fixLines = (p: PartnerPlace, may: MayDo, lang: Lang) => (p.schedule?.toFix ?? []).map((s) => fixLine(p, s, may, lang));

/** The list's To do: sessions to fix, then work nobody pays for, then addresses; each line names its place. */
export function listTodo(places: PartnerPlace[], may: MayDo, lang: Lang): ActLine[] {
  const named = (lines: (p: PartnerPlace) => ActLine[]) => places.flatMap((p) => lines(p).map((l) => ({ ...l, label: p.name })));
  return [...named((p) => fixLines(p, may, lang)), ...named((p) => payerLine(p, may, lang)), ...named((p) => mapLine(p, may, lang))];
}

/** One partner's To do: the same, with the incidents the office has not reviewed after its sessions. */
export function partnerTodo({ facility: p, incidents }: Pick<PartnerDetail, "facility" | "incidents">, may: MayDo, lang: Lang): ActLine[] {
  const w = staffWords(lang).office.partners.todo;
  const f = staffFormat(lang);
  return [
    ...fixLines(p, may, lang),
    ...(incidents?.open ?? []).map((i) => ({ key: `incident-${i.id}`, label: w.incident, text: w.incidentText(`${i.firstName} ${i.lastName}`, f.dateShort(i.day)), act: w.review, href: `/incidents/${i.id}` })),
    ...payerLine(p, may, lang),
    ...mapLine(p, may, lang),
  ];
}

/** Where a session stands: a badge. Its bill, or who entered it, goes beside the badge. */
export function sessionState(s: FacilitySession, lang: Lang): { text: string; tone: Tone } {
  const w = staffWords(lang).office.partners;
  const t = terms(lang);
  if (s.overdue) return { text: s.status === "in_progress" ? w.noCheckOut : w.noCheckIn, tone: "warning" };
  const text = t.facilitySessionStatus[s.status];
  if (s.status === "cancelled") return { text, tone: "muted" };
  if (s.status !== "done") return { text, tone: "waiting" };
  return s.flags[0] ? { text: t.visitFlagShort[s.flags[0].code], tone: "warning" } : { text, tone: "ok" };
}

/** What a session's row opens for whoever may change one: what happened to one whose day has passed, the form of a booked one, the bill of one billed. */
export function sessionOpens(s: FacilitySession, canEdit: boolean): string | null {
  if (canEdit && s.overdue) return sessionForm(s.facility.id, s.id, "fix");
  if (canEdit && s.status === "scheduled") return sessionForm(s.facility.id, s.id, "edit");
  return s.invoice ? `${BASE}/${s.invoice.id}` : null;
}

/** For the record's first tab: the next one booked, then the newest behind it, then any others booked. One to fix is never ahead: its day has passed. */
export function sessionsFirst(items: FacilitySession[]) {
  const ahead = items.filter((s) => !s.overdue && (s.status === "scheduled" || s.status === "in_progress"));
  return [...ahead.slice(0, 1), ...items.filter((s) => !ahead.includes(s)).reverse(), ...ahead.slice(1)];
}
