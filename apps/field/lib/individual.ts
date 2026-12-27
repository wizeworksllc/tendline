// VISIT-23: how one individual's page reads: who to call and why, how a goal
// is doing, and the hours left. Pure, so the tests check it without a page.
import { LEGAL_REPRESENTATIVES, type Language, listSort, MY_CLIENT_COMING_SORTS, MY_CLIENT_GOAL_SORTS, sortRows, type ClientContact, type MyClient, type MyClientGoal, type MyClientComingSort, type MyClientGoalSort, type MyClientVisits, type MyClientPlace, type ServiceUnit, type VisitCall } from "@tendline/contracts";
import type { FieldFormat, FieldWords, Terms } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";
import { goalAmount } from "./visit-record";

interface Words {
  t: FieldWords;
  f: FieldFormat;
  terms: Terms;
}

/** One person or desk to ring. No phone: the row says who they are and has no button. */
export interface CallRow {
  key: string;
  name: string;
  who: string;
  phone: string | null;
  /** To write to them, where the page gives one. */
  email?: string | null;
  /** A place, not a person: its initials are in a rounded square. */
  place?: true;
}

/** "Mother, speaks Spanish": who a contact is, and their language when it is not English. */
export function contactRole(c: { detail: string | null; relationship: ClientContact["relationship"]; language: Language }, { t, terms }: Pick<Words, "t" | "terms">): string {
  const who = c.detail || terms.contactRelationship[c.relationship];
  return c.language === "en" ? who : t.visit.calls.speaks(who, terms.language[c.language]);
}

/** A visit's calls (VISIT-21) as rows. */
export const visitCalls = (calls: VisitCall[], words: Pick<Words, "t" | "terms">): CallRow[] =>
  calls.map((c) => ({
    key: c.name + c.phone,
    name: c.name,
    who: c.kind === "contact" ? contactRole(c, words) : c.kind === "bcba" ? words.t.visit.calls.bcba : words.t.visit.calls.desk,
    phone: c.phone,
    ...(c.kind === "contact" || c.kind === "bcba" ? {} : { place: true as const }),
  }));

const desk = (k: MyClient, { t }: Words): CallRow[] => (k.facility ? [{ key: "desk", name: k.facility.name, who: t.visit.calls.desk, phone: k.facility.phone, place: true }] : []);
const bcba = (k: MyClient, { t }: Words): CallRow[] => (k.bcba ? [{ key: "bcba", name: k.bcba.name, who: t.visit.calls.bcba, phone: k.bcba.phone }] : []);
const coordinator = (k: MyClient, { t }: Words): CallRow[] => (k.coordinator ? [{ key: "coordinator", name: k.coordinator.name, who: t.clients.profile.coordinator, phone: k.coordinator.phone }] : []);
const contacts = (k: MyClient, words: Words): CallRow[] => k.contacts.map((c) => ({ key: c.id, name: c.name, who: contactRole(c, words), phone: c.phone }));

/** The calls to make from the Overview: the desk, the BCBA, then the family. Only people with a phone. */
export const quickCalls = (k: MyClient, words: Words): CallRow[] => [...desk(k, words), ...bcba(k, words), ...contacts(k, words), ...coordinator(k, words)].filter((c) => c.phone);

/** CRISIS-01: the BCBA, then the people who speak for the person or may be told. */
export const crisisCalls = (k: MyClient, words: Words): CallRow[] => [...bcba(k, words), ...contacts(k, words)].filter((c) => c.phone);

/** Everyone on the Profile: the contacts first, each with what the agency may share with them. */
export function allCalls(k: MyClient, words: Words): CallRow[] {
  const { t, f, terms } = words;
  const w = t.clients.profile;
  const people = k.contacts.map((c): CallRow => {
    const role = c.detail || terms.contactRelationship[c.relationship];
    const may = LEGAL_REPRESENTATIVES.includes(c.relationship) ? w.speaksFor(role, k.client.firstName) : c.releaseExpiresOn ? w.toldUntil(role, f.date(c.releaseExpiresOn)) : role;
    return { key: c.id, name: c.name, who: c.language === "en" ? may : w.speaks(may, terms.language[c.language]), phone: c.phone };
  });
  return [...people, ...desk(k, words), ...bcba(k, words), ...coordinator(k, words)];
}

/** The small line in a goal's row shows at most this many visits. */
export const TREND_VISITS = 8;

/** A goal's last values, with the first and the last of them in words. Null with no value yet. */
export function goalTrend(g: Pick<MyClientGoal, "method" | "points">, words: Pick<Words, "t" | "f">) {
  const points = g.points.slice(-TREND_VISITS);
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return null;
  return { points, now: goalAmount(g.method, last.value, words), then: points.length > 1 ? { amount: goalAmount(g.method, first.value, words), day: first.day } : null };
}

/** "Correct tries. Target 80% or more". */
export function goalHow(g: Pick<MyClientGoal, "method" | "target" | "direction">, words: Pick<Words, "t" | "f">): string {
  const w = words.t.clients.goals;
  return `${w.how[g.method]}. ${w.target(goalAmount(g.method, g.target, words), g.direction, g.method)}`;
}

/** D-161: what the goals sort by. The ones not reached yet are first. */
export const GOAL_START: MyClientGoalSort = "state";
export const goalColumns = ({ t }: Pick<Words, "t">): Record<MyClientGoalSort, SortColumn<MyClientGoalSort>> => ({
  name: { key: "name", label: t.clients.goals.goal, holds: "text" },
  last: { key: "last", label: t.clients.goals.lastScore, holds: "date" },
  state: { key: "state", label: t.clients.goals.state, holds: "status" },
});
/** The goals in the order asked. One never measured is last by its score. */
export const goalRows = (goals: readonly MyClientGoal[], sort: string | undefined): MyClientGoal[] =>
  sortRows(goals, listSort(sort, MY_CLIENT_GOAL_SORTS, GOAL_START), {
    name: (g) => g.name,
    last: (g) => g.points.at(-1)?.day,
    state: (g) => (g.status === "met" ? 2 : g.reached ? 1 : 0),
  });

/** D-161: what the coming visits sort by. The next one is first. */
export const COMING_START: MyClientComingSort = "when";
export const comingColumns = ({ t }: Pick<Words, "t">): Record<MyClientComingSort, SortColumn<MyClientComingSort>> => ({
  when: { key: "when", label: t.clients.visits.visit, holds: "date" },
  service: { key: "service", label: t.clients.visits.service, holds: "text" },
  who: { key: "who", label: t.clients.visits.who, holds: "text" },
  where: { key: "where", label: t.clients.visits.where, holds: "text" },
});
export type ComingVisit = MyClientVisits["coming"][number];
export const visitPlace = (v: ComingVisit, terms: Words["terms"]) => v.facility ?? terms.visitLocation[v.location];
/** The coming visits in the order asked; the ones of one service, person or place stay by time. */
export const comingRows = (visits: readonly ComingVisit[], sort: string | undefined, { terms }: Pick<Words, "terms">): ComingVisit[] =>
  sortRows(visits, listSort(sort, MY_CLIENT_COMING_SORTS, COMING_START), {
    when: (v) => `${v.start.day} ${v.start.time}`,
    service: (v) => v.service,
    who: (v) => v.staff,
    where: (v) => visitPlace(v, terms),
  });

/** What is left on one authorization: in hours where the unit is time, else in its own unit. */
export function unitsText(u: { unit: ServiceUnit; left: number; authorized: number }, f: FieldFormat) {
  const perHour = u.unit === "15min" ? 4 : u.unit === "hour" ? 1 : null;
  return perHour ? { time: true, left: f.units(u.left / perHour, "hour"), of: f.number(u.authorized / perHour, 2) } : { time: false, left: f.units(u.left, u.unit), of: f.number(u.authorized) };
}

/** "34" and "48 hours": what is used of one authorization, on the same units. */
export function unitsUsed(u: { unit: ServiceUnit; left: number; authorized: number }, f: FieldFormat) {
  const { left: total } = unitsText({ ...u, left: u.authorized }, f);
  const perHour = u.unit === "15min" ? 4 : 1;
  return { used: f.number((u.authorized - u.left) / perHour, 2), total };
}

/** "2 Fake Street, Clovis 93611"; empty with no street on file. */
export const addressText = (p: Pick<MyClientPlace, "addressLine" | "city" | "zip">): string =>
  p.addressLine ? [p.addressLine, [p.city, p.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ") : "";

/** APPR-03: "Marisol: “Say how long.”": what the reviewer wrote, after their first name. */
export const reviewerSaid = ({ by, words }: { by: string | null; words: string }, t: Pick<FieldWords, "home">): string => (by ? t.home.reviewer(by.split(" ")[0]!, `“${words}”`) : `“${words}”`);
