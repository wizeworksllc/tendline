// AUTH-08 (D-171): what the Authorizations page says about a row, its filters, its columns and its alert.
import { AUTHORIZATION_LIST_QUERY, AUTHORIZATION_MARKS, AUTHORIZATION_VIEW_START, AUTHORIZATION_VIEWS, authorizationMark, CLIENT_SERVICES, pickAuthorizations, type AuthorizationListQuery, type AuthorizationMark, type AuthorizationRow, type AuthorizationSort, type AuthorizationView } from "@tendline/contracts";
import type { StaffFormat, StaffWords, Terms } from "@tendline/i18n";
import type { IndexFilter } from "@tendline/ui/index-filters";
import type { SortColumn } from "@tendline/ui/list-sort";
import type { NoticeGroup } from "@tendline/ui/alerts";
import type { Tone } from "@/components/state-label";
import { fullName } from "@/lib/clients";
import { daysUntil } from "@/lib/format";

export const LIST = "/authorizations";
export const authorizationPage = (id: string) => `${LIST}/${id}`;
/** Rows in the opened pill; its link shows the rest. */
const IN_PILL = 5;

const TONE: Record<AuthorizationMark, Tone> = { requested: "waiting", ending: "warning", low: "warning", not_started: "waiting", in_effect: "ok", ended: "muted" };
export function markState(a: AuthorizationRow, today: string, t: StaffWords): { text: string; tone: Tone } {
  const mark = authorizationMark(a, today);
  return { text: t.authorizations.mark[mark], tone: TONE[mark] };
}

export const centerName = (c: AuthorizationRow["center"]) => c.shortName ?? c.name;

/** What words typed in the bar look through. */
export const rowText = (a: AuthorizationRow) => [fullName(a.client), a.client.uci, a.number, a.service.name, centerName(a.center), a.bcba?.name].filter(Boolean).join(" ");

/** The heading over what is left: hours when every service on the list is by the hour. */
export function columnsFor(items: readonly AuthorizationRow[], t: StaffWords): Record<AuthorizationSort, SortColumn<AuthorizationSort>> {
  const w = t.authorizations;
  return {
    client: { key: "client", label: w.individual, holds: "text" },
    service: { key: "service", label: w.service, holds: "text" },
    center: { key: "center", label: w.center, holds: "text" },
    left: { key: "left", label: items.length && items.every((a) => a.service.unit === "hour") ? w.hoursLeft : w.unitsLeft, holds: "number" },
    ends: { key: "ends", label: w.ends, holds: "date" },
    status: { key: "status", label: w.status, holds: "status" },
  };
}

/** What each column sorts by. Left is the share left, so 3 of 24 hours comes before 10 of 40. */
export const sortsBy = (today: string): Record<AuthorizationSort, (a: AuthorizationRow) => string | number> => ({
  client: (a) => fullName(a.client),
  service: (a) => a.service.name,
  center: (a) => centerName(a.center),
  left: (a) => (a.unitsAuthorized - a.unitsUsed) / a.unitsAuthorized,
  ends: (a) => a.endDate,
  status: (a) => AUTHORIZATION_MARKS.indexOf(authorizationMark(a, today)),
});

export const askedFrom = (raw: Record<string, string | undefined>): AuthorizationListQuery => Object.fromEntries(AUTHORIZATION_LIST_QUERY.map((k) => [k, raw[k] || undefined]));

/** The list with these filters. Ids and fixed words only, never a name. */
export function listHref(asked: AuthorizationListQuery, view: AuthorizationView, path = LIST): string {
  const p = new URLSearchParams(Object.entries({ ...asked, view: view === AUTHORIZATION_VIEW_START ? undefined : view }).filter(([, v]) => v) as [string, string][]);
  return `${path}${p.size ? `?${p}` : ""}`;
}

/** everyone: the reader sees the whole agency, so a BCBA to filter by makes sense. */
export function authorizationFilters(items: readonly AuthorizationRow[], asked: AuthorizationListQuery, everyone: boolean, t: StaffWords, terms: Terms): IndexFilter[] {
  const w = t.authorizations;
  const n = (over: AuthorizationListQuery) => pickAuthorizations(items, { ...asked, ...over }).length;
  const byName = (rows: { id: string; name: string }[]) => [...new Map(rows.map((r) => [r.id, r.name]))].sort((a, b) => a[1].localeCompare(b[1]));
  const centers = byName(items.map((a) => ({ id: a.center.id, name: centerName(a.center) })));
  const bcbas = byName(items.flatMap((a) => (a.bcba ? [a.bcba] : [])));
  const kinds = CLIENT_SERVICES.filter((k) => items.some((a) => a.service.kind === k));
  return [
    { key: "view", label: w.status, icon: "status", start: AUTHORIZATION_VIEW_START, options: AUTHORIZATION_VIEWS.map((v) => ({ value: v, label: w.view[v], count: n({ view: v }) })) },
    { key: "center", label: w.center, icon: "center", options: [{ value: "", label: w.everyCenter, count: n({ center: undefined }) }, ...centers.map(([value, label]) => ({ value, label, count: n({ center: value }) }))] },
    { key: "kind", label: w.service, icon: "kind", options: [{ value: "", label: w.everyService, count: n({ kind: undefined }) }, ...kinds.map((k) => ({ value: k, label: terms.service[k], count: n({ kind: k }) }))] },
    ...(everyone && bcbas.length ? [{ key: "bcba", label: t.clients.field.bcba, icon: "staff" as const, options: [{ value: "", label: w.everyBcba, count: n({ bcba: undefined }) }, ...bcbas.map(([value, label]) => ({ value, label, count: n({ bcba: value }) }))] }] : []),
  ];
}

/** AUTH-04: what ends within 30 days and nobody asked to renew, soonest first, whatever the list shows. */
export function endingGroups(items: readonly AuthorizationRow[], today: string, act: string, t: StaffWords, f: StaffFormat): NoticeGroup[] {
  const w = t.authorizations;
  const soon = items.filter((a) => a.ending && a.status !== "renewal_requested");
  return [
    {
      key: "ending",
      tone: "warning",
      title: w.pill.title(soon.length),
      short: w.pill.short(soon.length),
      text: w.pill.text,
      ids: soon.map((a) => a.id),
      items: soon.slice(0, IN_PILL).map((a) => ({ id: a.id, title: fullName(a.client), text: a.service.name, aside: f.dateShort(a.endDate), facts: [{ label: w.ends, value: w.daysLeft(daysUntil(a.endDate, today)), warn: true }], act: { label: act, href: authorizationPage(a.id) } })),
      list: { href: listHref({}, "ending"), label: w.pill.list },
      over: true,
    },
  ];
}
