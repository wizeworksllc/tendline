// CRISIS-02: a crisis call on this device, from the first tap on a name to
// "Save call". What is typed is kept encrypted here at once (outbox.ts
// keepDraft), so the call goes on when the reader opens another page, the app
// closes, or the signal drops. Pure, but for saving: the tests check the rules.
import type { CrisisClient, CrisisConcern, CrisisOutcome, FollowUpKind, LocalTime, PhoneCall, PlanStep } from "@tendline/contracts";
import { isOffline } from "./outbox";

/** The step titles tried on this call, each with when it was tapped (device clock). */
export type Tried = Record<string, number>;

/** "Who is calling" when it is none of the contacts. */
export const OTHER = "other";

export interface CrisisDraft {
  clientId: string;
  /** The individual's initials, for the bar on other pages. Never the name. */
  initials: string;
  /** Who is on the call: someone else signed in on this device never sees it. */
  by: string;
  /** "call": on the phone. "after": the call is over and waits to be saved. */
  stage: "call" | "after";
  /** When the clock started, on the device clock. */
  openedAt: number;
  endedAt: number | null;
  /** It ran so long that it was left open: the length is a guess to check. */
  leftOpen: boolean;
  /** CRISIS-06: the call from the crisis number this log is for. */
  phoneCall: PhoneCall | null;
  when: LocalTime;
  caller: string;
  /** The contact tapped for "Who is calling", or OTHER for typed words. */
  callerPick: string | null;
  concerns: CrisisConcern[];
  situation: string;
  actions: string;
  /** Typed by the person. Null: the length is the timer's, or the phone line's. */
  minutes: string | null;
  outcome: CrisisOutcome | null;
  /** When 911 was called, as marked. */
  emergencyCalledAt: LocalTime | null;
  followUp: FollowUpKind;
  doer: string;
  followUpNote: string;
  tried: Tried;
}

const PREFIX = "crisis:";
/** The draft of the call about this individual: one for each, on a device. */
export const crisisDraftId = (clientId: string) => PREFIX + clientId;
export const isCrisisDraft = (id: string) => id.startsWith(PREFIX);

/** No call runs this long: the device was put away with the call still open. */
export const LEFT_OPEN_MS = 3 * 3600_000;
/** The longest call the log takes. */
export const MAX_MINUTES = 600;

export const newCall = (x: Pick<CrisisDraft, "clientId" | "initials" | "by" | "when" | "phoneCall" | "openedAt"> & { caller: string }): CrisisDraft => ({
  stage: "call",
  endedAt: null,
  leftOpen: false,
  callerPick: x.caller ? OTHER : null,
  concerns: [],
  situation: "",
  actions: "",
  minutes: null,
  outcome: null,
  emergencyCalledAt: null,
  followUp: "none",
  doer: "",
  followUpNote: "",
  tried: {},
  ...x,
});

/**
 * "Wrong person": the same call, now about someone else. The clock, what is
 * happening, what was heard and the 911 mark stay. The caller, the steps tried
 * and who goes belong to the first person, so they start again.
 */
export const carryTo = (d: CrisisDraft, to: Pick<CrisisDraft, "clientId" | "initials">): CrisisDraft => ({
  ...d,
  clientId: to.clientId,
  initials: to.initials,
  ...(d.callerPick === OTHER ? {} : { caller: "", callerPick: null }),
  tried: {},
  followUp: "none",
  doer: "",
  followUpNote: "",
});

/** A draft put back: one left open for hours ended when it was last touched, and its length needs a look. */
export function reopened(d: CrisisDraft, keptAt: number, now: number): CrisisDraft {
  if (d.stage !== "call" || d.phoneCall?.seconds != null || now - d.openedAt < LEFT_OPEN_MS) return d;
  return { ...d, stage: "after", endedAt: keptAt, leftOpen: true };
}

/** The clock: the phone line's length when the line says the call is over, else from the first tap to now or the end. */
export function callSeconds(d: Pick<CrisisDraft, "openedAt" | "endedAt" | "phoneCall">, now: number): number {
  return d.phoneCall?.seconds ?? Math.max(0, Math.floor(((d.endedAt ?? now) - d.openedAt) / 1000));
}

/** The length to save: typed, or the clock rounded up to whole minutes. Null when what was typed is not one. */
export function callMinutes(d: Pick<CrisisDraft, "openedAt" | "endedAt" | "phoneCall" | "minutes">, now: number): number | null {
  if (d.minutes !== null) {
    const n = /^\d{1,3}$/.test(d.minutes.trim()) ? Number(d.minutes) : 0;
    return n >= 1 && n <= MAX_MINUTES ? n : null;
  }
  return Math.min(MAX_MINUTES, Math.max(1, Math.ceil(callSeconds(d, now) / 60)));
}

export type Missing = "caller" | "concerns" | "situation" | "outcome" | "followUpStaffId";

/** What the log still needs, in the order the screen asks. */
export const missingFrom = (d: CrisisDraft): Missing[] => [
  ...(d.caller.trim() ? [] : (["caller"] as const)),
  ...(d.concerns.length ? [] : (["concerns"] as const)),
  ...(d.outcome ? [] : (["outcome"] as const)),
  ...(d.situation.trim() ? [] : (["situation"] as const)),
  ...(d.followUp === "none" || d.doer ? [] : (["followUpStaffId"] as const)),
];

/** The steps to follow on a call: the plan's card section, each title once, since the call saves them by title. */
export function crisisSteps(plan: Pick<NonNullable<CrisisClient["plan"]>, "sections" | "content"> | null): PlanStep[] {
  const section = plan?.sections.find((s) => s.kind === "steps" && s.onCard);
  if (!plan || !section) return [];
  const steps = ((plan.content[section.key] ?? []) as PlanStep[]).map((s) => ({ ...s, title: s.title.trim() }));
  return steps.filter((s, i) => s.title && steps.findIndex((x) => x.title === s.title) === i);
}

/** The step to open after `from` was tried: the next one not tried, going round, or -1 when all were. */
export function stepAfter(titles: readonly string[], tried: Readonly<Tried>, from: number): number {
  for (let k = 1; k <= titles.length; k++) {
    const i = (from + k) % titles.length;
    if (!(titles[i]! in tried)) return i;
  }
  return -1;
}

/** "911 called": marked with the time, and the call ended that way. Taking it back clears both. */
export const mark911 = (d: Pick<CrisisDraft, "emergencyCalledAt" | "outcome">, at: LocalTime | null): Pick<CrisisDraft, "emergencyCalledAt" | "outcome"> =>
  at ? { emergencyCalledAt: at, outcome: "emergency" } : { emergencyCalledAt: null, outcome: d.outcome === "emergency" ? null : d.outcome };

/**
 * The time on the call's own clock: when it came in, plus how long it has run.
 * A device whose clock is wrong still marks the right time, never one ahead of the server's.
 */
export function callTime(d: Pick<CrisisDraft, "when" | "openedAt">, now: number): LocalTime {
  const at = Date.parse(`${d.when.day}T${d.when.time}Z`) + Math.max(0, Math.floor((now - d.openedAt) / 60_000)) * 60_000;
  const [day, time] = new Date(at).toISOString().split("T");
  return { day: day!, time: time!.slice(0, 5) };
}

/** The address of the call screen for an open call. */
export const callHref = (d: Pick<CrisisDraft, "clientId" | "phoneCall">) => `/crisis/new?client=${d.clientId}${d.phoneCall ? `&call=${d.phoneCall.id}` : ""}`;

/** What "Save call" did: sent, with the server's answer, or not sent because there is no connection. */
export type Ended<T> = { sent: true; result: T } | { sent: false };

/**
 * Run the save. With no connection, or when the request never reached the
 * server, nothing is sent and the draft stays on the device. A refusal from
 * the server is an answer, not a lost connection.
 */
export async function endCall<T>(save: () => Promise<T>, online: boolean): Promise<Ended<T>> {
  if (!online) return { sent: false };
  try {
    return { sent: true, result: await save() };
  } catch (e) {
    if (!isOffline(e)) throw e;
    return { sent: false };
  }
}
