import { describe, expect, it } from "vitest";
import type { PhoneCall, PlanSectionTemplate } from "@tendline/contracts";
import {
  callHref, callMinutes, callSeconds, callTime, carryTo, crisisDraftId, crisisSteps, endCall, isCrisisDraft, LEFT_OPEN_MS, mark911, missingFrom, newCall, OTHER, reopened, stepAfter,
  type CrisisDraft,
} from "@/lib/crisis-call";

const T0 = Date.parse("2026-12-20T09:00:00Z");
const MIN = 60_000;
const when = { day: "2026-12-20", time: "23:58" };
const line = (seconds: number | null): PhoneCall => ({ id: "p1", from: "+15550100777", receivedAt: when, state: seconds === null ? "answered" : "ended", seconds, routedTo: null, logged: false });
const draft = (x: Partial<CrisisDraft> = {}): CrisisDraft => ({ ...newCall({ clientId: "c1", initials: "JR", by: "me", when, phoneCall: null, openedAt: T0, caller: "" }), ...x });

describe("the crisis call on the device (CRISIS-02)", () => {
  it("CRISIS-02 keeps one draft per individual, named by ID only", () => {
    expect(crisisDraftId("0b7f")).toBe("crisis:0b7f");
    expect(isCrisisDraft("crisis:0b7f")).toBe(true);
    expect(isCrisisDraft("note:0b7f")).toBe(false);
    expect(callHref(draft())).toBe("/crisis/new?client=c1");
    expect(callHref(draft({ phoneCall: line(null) }))).toBe("/crisis/new?client=c1&call=p1");
  });

  it("CRISIS-02 the clock runs from the first tap to now, then stops when the call ends", () => {
    expect(callSeconds(draft(), T0 + 252_000)).toBe(252);
    expect(callSeconds(draft({ endedAt: T0 + 100_000 }), T0 + 252_000)).toBe(100);
    // A device clock moved back never shows a time below zero.
    expect(callSeconds(draft(), T0 - 5000)).toBe(0);
  });

  it("CRISIS-02 CRISIS-06 the length is the timer rounded up, the phone line's when it knows, or what was typed", () => {
    expect(callMinutes(draft(), T0 + 4000)).toBe(1);
    expect(callMinutes(draft(), T0 + 5 * MIN + 1000)).toBe(6);
    expect(callMinutes(draft({ phoneCall: line(125) }), T0 + 40 * MIN)).toBe(3);
    expect(callMinutes(draft({ minutes: " 12 " }), T0)).toBe(12);
    for (const minutes of ["", "0", "601", "ten", "4.5"]) expect(callMinutes(draft({ minutes }), T0), minutes).toBeNull();
  });

  it("CRISIS-02 the 911 time goes on from the call's own start, past midnight, whatever the device clock says", () => {
    expect(callTime(draft(), T0 + 30_000)).toEqual(when);
    expect(callTime(draft(), T0 + 4 * MIN)).toEqual({ day: "2026-12-21", time: "00:02" });
  });

  it("CRISIS-02 911 called sets how it ended, and taking it back clears only that", () => {
    expect(mark911(draft(), when)).toEqual({ emergencyCalledAt: when, outcome: "emergency" });
    expect(mark911(draft({ emergencyCalledAt: when, outcome: "emergency" }), null)).toEqual({ emergencyCalledAt: null, outcome: null });
    expect(mark911(draft({ emergencyCalledAt: when, outcome: "calmed" }), null)).toEqual({ emergencyCalledAt: null, outcome: "calmed" });
  });

  it("CRISIS-02 a wrong person keeps the call: the clock, what is happening, the words and the 911 mark go to the next one", () => {
    const first = draft({ openedAt: T0 - MIN, concerns: ["elopement"], situation: "Left by the gate", emergencyCalledAt: when, outcome: "emergency", callerPick: "k1", caller: "Ana, Mother", tried: { Wait: T0 }, followUp: "visit", doer: "s1", followUpNote: "Soon" });
    // The second one is a whole new call: none of its empty answers may win.
    const moved = carryTo(first, draft({ clientId: "c2", initials: "AS" }));
    expect(moved).toMatchObject({ clientId: "c2", initials: "AS", openedAt: T0 - MIN, concerns: ["elopement"], situation: "Left by the gate", emergencyCalledAt: when, outcome: "emergency" });
    expect(moved).toMatchObject({ caller: "", callerPick: null, tried: {}, followUp: "none", doer: "", followUpNote: "" });
    expect(carryTo(draft({ callerPick: OTHER, caller: "A neighbor" }), draft({ clientId: "c2" })).caller).toBe("A neighbor");
  });

  it("CRISIS-02 a call left open for hours ended when it was last touched, and asks for its length", () => {
    const kept = T0 + 9 * MIN;
    expect(reopened(draft(), kept, T0 + LEFT_OPEN_MS - 1)).toEqual(draft());
    expect(reopened(draft(), kept, T0 + LEFT_OPEN_MS)).toMatchObject({ stage: "after", endedAt: kept, leftOpen: true });
    const over = draft({ stage: "after", endedAt: kept });
    expect(reopened(over, kept, T0 + LEFT_OPEN_MS)).toBe(over);
  });

  it("CRISIS-02 CRISIS-04 names the answers still missing", () => {
    expect(missingFrom(draft())).toEqual(["caller", "concerns", "outcome", "situation"]);
    const full = draft({ caller: "Ana, Mother", concerns: ["other"], outcome: "calmed", situation: "Loud noise" });
    expect(missingFrom(full)).toEqual([]);
    expect(missingFrom({ ...full, followUp: "visit" })).toEqual(["followUpStaffId"]);
    expect(missingFrom({ ...full, situation: "  " })).toEqual(["situation"]);
  });
});

describe("the plan's steps on a call (CRISIS-03)", () => {
  it("CRISIS-03 Tried it opens the next step not tried, going round, until all are", () => {
    const titles = ["One", "Two", "Three"];
    expect(stepAfter(titles, {}, -1)).toBe(0);
    expect(stepAfter(titles, { Two: 1 }, 1)).toBe(2);
    expect(stepAfter(titles, { Two: 1, Three: 1 }, 2)).toBe(0);
    expect(stepAfter(titles, { One: 1, Two: 1, Three: 1 }, 0)).toBe(-1);
  });

  it("CRISIS-03 the steps are the plan's card section, each title once", () => {
    const step = (title: string) => ({ title, do: "", say: "" });
    const sections: PlanSectionTemplate[] = [{ key: "bg", title: "Background", kind: "text" }, { key: "help", title: "Steps", kind: "steps", onCard: 6 }];
    const plan = { sections, content: { help: [step(" Wait "), step("Wait"), step(""), step("Talk")] } };
    expect(crisisSteps(plan).map((s) => s.title)).toEqual(["Wait", "Talk"]);
    expect(crisisSteps(null)).toEqual([]);
  });
});

describe("saving a crisis call (CRISIS-02)", () => {
  const save = (sent: string[]) => async () => {
    sent.push("call");
    return { error: null };
  };

  it("CRISIS-02 Save call runs the save and returns the server's answer", async () => {
    const sent: string[] = [];
    expect(await endCall(save(sent), true)).toEqual({ sent: true, result: { error: null } });
    expect(sent).toEqual(["call"]);
  });

  it("CRISIS-02 Save call with no connection sends nothing, so the draft stays on the device", async () => {
    const sent: string[] = [];
    expect(await endCall(save(sent), false)).toEqual({ sent: false });
    expect(sent).toEqual([]);
  });

  it("CRISIS-02 a request that never reaches the server counts as no connection", async () => {
    expect(await endCall(() => Promise.reject(new TypeError("Failed to fetch")), true)).toEqual({ sent: false });
  });
});
