// REF-04, REF-05 (D-117): what the Referrals page says to do first, and where
// one referral stands. Pure, so the test can hold made-up data.
import { REFERRAL_FINAL, REFERRAL_WARN_HOURS, type Language, type ReferralDetail, type ReferralEvent, type ReferralNext, type ReferralSummary, type ReferralTodo } from "@tendline/contracts";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import type { NoticeGroup } from "@tendline/ui/alerts";
import type { ActLine } from "@/components/act-list";
import type { Tone } from "@/components/state-label";
import { fullName } from "@/lib/clients";
import { dueText, left } from "@/lib/referrals";

export const referralPage = (id: string) => `/referrals/${id}`;
/** The words in the address that open a form. */
export const OPEN = { contact: "contact" } as const;
/** The website form's path in this app that takes a new referral with its PDF. */
export const ADD_PATH = "/referrals/add";
export const filesPath = (id: string) => `${referralPage(id)}/files`;

/** A value list's words for only these codes, in this order, for a form's choices. */
export const pick = <K extends string>(keys: readonly K[], names: Record<K, string>) => Object.fromEntries(keys.map((k) => [k, names[k]]));

export const isOpen = (r: Pick<ReferralSummary, "status">) => !REFERRAL_FINAL.includes(r.status);
export const shortCenter = (c: ReferralSummary["regionalCenter"]) => c.shortName ?? c.name;
/** A language inside a sentence: "speaks Spanish", "habla español". */
export const spoken = (l: Language, lang: Lang) => (lang === "es" ? terms(lang).language[l].toLocaleLowerCase("es") : terms(lang).language[l]);

/** D-117: the late first answers, then the steps whose day has come, then the referrals nobody planned. */
export function listTodo(todo: ReferralTodo, may: { intake: boolean }, lang: Lang): ActLine[] {
  const page = staffWords(lang).clients.referrals;
  const w = page.todo;
  const f = staffFormat(lang);
  const open = (id: string) => ({ act: w.open, href: referralPage(id) });
  const contact = (id: string) => (may.intake ? { act: page.contact.action, href: `${referralPage(id)}?open=${OPEN.contact}` } : open(id));
  return [
    ...todo.late.map((r) => ({ key: r.id, label: w.late, text: w.lateText(fullName(r), r.coordinator, f.shortDay(r.receivedAt.day)), ...contact(r.id) })),
    ...(todo.noAuthorization ? [{ key: `accepted-${todo.noAuthorization}`, label: w.accepted, text: w.noAuthorization(todo.noAuthorization), act: w.seeThem, href: "/referrals?status=accepted" }] : []),
    ...todo.due.map((r) => ({
      key: r.id,
      label: r.next.step === "look_again" ? w.waitlist : w.due,
      text: [w.step[r.next.step](fullName(r), r.coordinator), r.next.staff && w.by(r.next.staff.name)].filter(Boolean).join(" "),
      ...open(r.id),
    })),
    ...todo.unplanned.map((r) => ({ key: r.id, label: w.unplanned, text: w.unplannedText(fullName(r), r.lastContactOn && f.dateShort(r.lastContactOn)), ...contact(r.id) })),
  ];
}

/** D-159: the pill: the late next steps first, as the list's red tile counts them, then the rest of what to do. */
export function todoGroups(todo: ReferralTodo, may: { intake: boolean }, today: string, lang: Lang): NoticeGroup[] {
  const w = staffWords(lang).clients.referrals.todo;
  const late = new Set([...todo.late, ...todo.due.filter((r) => r.next.on < today && r.next.step !== "look_again")].map((r) => r.id));
  const lines = listTodo(todo, may, lang);
  const group = (key: string, some: ActLine[]) => ({
    key,
    ids: some.map((x) => x.key),
    items: some.map((x) => ({ id: x.key, title: x.label, text: x.text, ...(x.act && x.href ? { act: { label: x.act, href: x.href } } : {}) })),
  });
  const first = lines.filter((x) => late.has(x.key));
  const rest = lines.filter((x) => !late.has(x.key));
  return [
    { ...group("late", first), tone: "error", title: w.lateTitle(first.length), short: w.lateShort(first.length), list: { href: "/referrals?due=late", label: w.lateList }, over: true },
    { ...group("more", rest), tone: "warning", title: w.moreTitle(rest.length) },
  ];
}

/** D-159: the list's Next step and Due: a new referral waits for its first answer; a decided one has no due day. */
export function nextStep(r: ReferralSummary, today: string, lang: Lang): { text: string; sub: string | null; due: { text: string; tone: Tone } | null } {
  const w = staffWords(lang).clients.referrals;
  const f = staffFormat(lang);
  const now = standing(r, today, lang);
  if (r.status === "new") {
    const minutes = r.minutesLeft ?? 0;
    return { text: w.firstAnswer, sub: now.sub, due: minutes < 0 ? { text: w.todo.late, tone: "error" } : { text: left(minutes, lang), tone: minutes < REFERRAL_WARN_HOURS * 60 ? "warning" : "waiting" } };
  }
  if (!isOpen(r) || !r.next) return { text: now.text, sub: now.sub, due: null };
  const due = r.next.on < today ? { text: w.todo.late, tone: "error" as const } : r.next.on === today ? { text: w.next.today, tone: "warning" as const } : { text: f.label(f.dateShort(r.next.on)), tone: "waiting" as const };
  return { text: terms(lang).referralNextStep[r.next.step], sub: r.next.step === "look_again" ? now.sub : (r.next.staff?.name ?? null), due };
}

export interface Standing {
  text: string;
  sub: string | null;
  /** error: late. warning: act soon. null: on its way. */
  tone: Extract<Tone, "error" | "warning"> | null;
}

/** The list's second column: the clock, the next step, or the decision, in two short lines. */
export function standing(r: ReferralSummary, today: string, lang: Lang): Standing {
  const w = staffWords(lang).clients.referrals.next;
  const words = terms(lang);
  const f = staffFormat(lang);
  const why = r.why ? words.referralReason[r.why] : r.lastNote;
  switch (r.status) {
    case "new": {
      const minutes = r.minutesLeft ?? 0;
      const due = dueText(r.respondBy, today, lang);
      if (minutes < 0) return { text: w.late(left(-minutes, lang)), sub: w.wasDue(due), tone: "error" };
      return { text: w.left(left(minutes, lang)), sub: w.answerBy(due), tone: minutes < REFERRAL_WARN_HOURS * 60 ? "warning" : null };
    }
    case "accepted":
      return r.noAuthorization ? { text: w.noAuthorization, sub: w.accepted(f.dateShort(r.decidedOn!)), tone: "warning" } : { text: w.accepted(f.dateShort(r.decidedOn!)), sub: null, tone: null };
    case "declined":
      return { text: w.declined(f.dateShort(r.decidedOn!)), sub: why, tone: null };
    case "contacted":
    case "waitlisted": {
      if (!r.next) return { text: w.nothing, sub: r.lastContactOn ? w.lastContact(f.dateShort(r.lastContactOn)) : w.noContact, tone: "warning" };
      const past = r.next.on < today;
      const day = r.next.on === today ? w.today : past ? w.was(f.dateShort(r.next.on)) : f.label(f.dateShort(r.next.on));
      if (r.next.step === "look_again") return { text: past || r.next.on === today ? `${words.referralNextStep.look_again}: ${day}` : w.lookAgain(day), sub: why, tone: past ? "warning" : null };
      return { text: words.referralNextStep[r.next.step], sub: [day, r.next.staff?.name].filter(Boolean).join(", "), tone: past ? "warning" : null };
    }
  }
}

/** What matters most of the last 90 days, first. */
const RISK_ORDER = ["hospital", "police", "self_harm", "harm_others", "elopement", "property"] as const satisfies readonly ReferralSummary["risks"][number][]; // slop-ok: an order of importance, not the list

/** The one badge beside a name while a referral is open: too young for the service (REF-07), or what happened lately (REF-02). */
export function personBadge(r: ReferralSummary, lang: Lang): string | null {
  if (!isOpen(r)) return null;
  if (r.reviewAge !== null) return staffWords(lang).clients.referrals.under(r.reviewAge);
  const risk = RISK_ORDER.find((x) => r.risks.includes(x));
  return risk ? terms(lang).referralRiskShort[risk] : null;
}

/** "Next: Call the coordinator, on Mon, Dec 21". */
export function nextLine(next: ReferralNext, today: string, lang: Lang): string {
  const w = staffWords(lang).clients.referrals.box;
  const day = staffFormat(lang).shortDay(next.on);
  return w.next(terms(lang).referralNextStep[next.step], next.on === today ? w.today : next.on < today ? w.was(day) : w.on(day));
}

/** One line of the history: what happened, in plain words. */
export function eventText(e: ReferralEvent, source: ReferralSummary["source"], lang: Lang): string {
  const w = staffWords(lang).clients.referrals.event;
  if (e.kind === "contact" && e.who) {
    if (e.how === "email") return e.reached && e.who === "coordinator" ? w.answered : w.wrote[e.who];
    return (e.reached ? w.talked : w.message)[e.who];
  }
  if (e.kind === "email") return e.reached ? w.told : w.notTold;
  if (e.kind === "details") return w.details;
  if (e.kind === "file") return w.file;
  return e.status === "new" ? w[source] : w[e.status];
}

/** The email with the decision did not go out, and nobody has contacted them since: the coordinator does not know yet. */
export function emailFailed(r: Pick<ReferralDetail, "events">): boolean {
  const last = r.events.findLast((e) => e.kind === "email" || e.kind === "contact");
  return last?.kind === "email" && last.reached === false;
}
