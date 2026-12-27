import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { ReferralEvent, ReferralSummary, ReferralTodo } from "@tendline/contracts";
import { staffWords, terms } from "@tendline/i18n";
import { emailFailed, eventText, listTodo, nextLine, personBadge, standing } from "../app/referrals/referrals";

const read = (path: string) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");
const TODAY = "2026-12-21";

const referral = (over: Partial<ReferralSummary> = {}): ReferralSummary => ({
  id: "11111111-1111-4111-8111-111111111111",
  receivedAt: { day: "2026-12-18", time: "13:52" },
  respondBy: { day: TODAY, time: "13:52" },
  respondedAt: null,
  source: "email",
  regionalCenter: { id: "c", name: "Eastside Regional Center", shortName: "ERC" },
  coordinator: { name: "Yer Lee", email: null, phone: "(559) 555-0130" },
  firstName: "Marco",
  lastName: "Mendoza",
  service: "crisis",
  status: "new",
  minutesLeft: 536,
  answeredInMinutes: null,
  answeredLateMinutes: null,
  reviewAge: null,
  lastNote: null,
  dob: "2011-03-04",
  age: 15,
  risks: [],
  next: null,
  lastContactOn: null,
  why: null,
  decidedOn: null,
  noAuthorization: false,
  ...over,
});

const event = (over: Partial<ReferralEvent>): ReferralEvent => ({ kind: "status", status: "new", note: "", at: { day: TODAY, time: "09:00" }, by: null, how: null, who: null, reached: null, reason: null, ...over });

describe("Referrals list (D-117)", () => {
  it("REF-04 REF-05 says where each referral stands: the clock, the next step or the decision", () => {
    const say = (over: Partial<ReferralSummary>) => {
      const s = standing(referral(over), TODAY, "en");
      // The clock keeps a number and its unit on one line with a no-break space.
      return [s.text.replace(/\s/g, " "), s.sub && s.sub.replace(/\s/g, " "), s.tone];
    };
    expect(say({})).toEqual(["8 h left", "Answer by 1:52 PM today", null]);
    expect(say({ minutesLeft: 90 })[2]).toBe("warning");
    expect(say({ minutesLeft: -2 * 24 * 60 })).toEqual(["Late by 2 days", expect.stringMatching(/^Was due /), "error"]);
    expect(say({ status: "contacted", minutesLeft: null, next: { step: "wait_ipp", on: TODAY, staff: { id: "s", name: "Daniela Ortiz" } } })).toEqual(["Get the IPP", "Today, Daniela Ortiz", null]);
    expect(say({ status: "contacted", minutesLeft: null, next: { step: "wait_ipp", on: "2026-12-18", staff: null } })[2]).toBe("warning");
    expect(say({ status: "contacted", minutesLeft: null, lastContactOn: "2026-12-17" })).toEqual(["Nothing planned", "Last contact Dec 17", "warning"]);
    expect(say({ status: "waitlisted", minutesLeft: null, why: "no_language", next: { step: "look_again", on: "2027-01-04", staff: null } })).toEqual([expect.stringMatching(/^Look again /), terms("en").referralReason.no_language, null]);
    expect(say({ status: "accepted", minutesLeft: null, decidedOn: "2026-12-10", noAuthorization: true })[2]).toBe("warning");
    // An old decline has its reason in words only.
    expect(say({ status: "declined", minutesLeft: null, decidedOn: "2026-12-10", lastNote: "Outside our area." })[1]).toBe("Outside our area.");
  });

  it("REF-02 REF-07 puts one short badge beside a name: the age first, then the worst of the last 90 days, and none once it is decided", () => {
    expect(personBadge(referral({ reviewAge: 12, risks: ["police"] }), "en")).toBe("Under 12");
    expect(personBadge(referral({ risks: ["property", "police", "hospital"] }), "en")).toBe(terms("en").referralRiskShort.hospital);
    expect(personBadge(referral(), "en")).toBeNull();
    expect(personBadge(referral({ status: "declined", risks: ["police"] }), "en")).toBeNull();
  });

  it("REF-04 AUTH-01 To do puts late answers first, and opens the form that ends the wait", () => {
    const who = (id: string) => ({ id, firstName: "Marco", lastName: "Mendoza" });
    const todo: ReferralTodo = {
      late: [{ ...who("a"), coordinator: "Yer Lee", receivedAt: { day: "2026-12-17", time: "11:11" } }],
      due: [{ ...who("b"), coordinator: "Yer Lee", next: { step: "wait_ipp", on: TODAY, staff: { id: "s", name: "Daniela Ortiz" } } }],
      unplanned: [{ ...who("c"), lastContactOn: "2026-12-17" }],
      noAuthorization: 2,
    };
    const lines = listTodo(todo, { intake: true }, "en");
    expect(lines.map((l) => [l.key, l.href])).toEqual([
      ["a", "/referrals/a?open=contact"],
      ["accepted-2", "/referrals?status=accepted"],
      ["b", "/referrals/b"],
      ["c", "/referrals/c?open=contact"],
    ]);
    expect(lines[0]!.text).toBe("Marco Mendoza has waited since Thu, Dec 17. Talk with Yer Lee now.");
    // A BCBA reads referrals and does not answer them, so nothing opens a form.
    expect(listTodo(todo, { intake: false }, "en").every((l) => !l.href?.includes("open="))).toBe(true);
    expect(listTodo({ late: [], due: [], unplanned: [], noAuthorization: 0 }, { intake: true }, "en")).toEqual([]);
  });

  it("REF-04 CLIENT-01 names the person in full, in one table that stacks on a phone", () => {
    const table = read("app/referrals/referrals-table.tsx");
    expect(table).toContain("fullName(r)");
    expect(table).not.toContain("shortName(");
    expect(table).toContain('<Table size="sm" stack="xl">');
  });

  it("REF-04 REF-05 D-131 follows the index page standard: a Status filter, not tabs, and a Table and Cards switch", () => {
    const page = read("app/referrals/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).toContain("<StatStrip");
    expect(page).toContain("<IndexViews");
    expect(page).toContain("<ReferralToolbar");
    // view now says Table or Cards: an old ?view=accepted link opens ?status=accepted.
    expect(page).toContain('redirect(oldStatus === "open" ? "/referrals" : `/referrals?status=${oldStatus}`)');
    // DASH-02: the late first answers are a number of the strip and a filter of Open.
    expect(page).toContain('href: href({ status: undefined, due: "late" }), current: late');
    const filters = read("app/referrals/filters.tsx");
    expect(filters).toContain('{ key: "status", label: w.statusTabs, place: "row", start: "open", resets: ["due"], options: statuses }');
    expect(filters).toContain('{ value: "late", label: w.lateDue, count: late }');
    // The search box sits in the toolbar; its words filter in the browser and never reach the address.
    expect(filters).toContain("<ReferralSearchBox />");
    expect(read("app/referrals/referrals-table.tsx")).toContain("const SearchContext = createContext");
  });

  it("REF-04 D-131 gives each card the row's facts, initials for the person, and the name's link over the card", () => {
    const table = read("app/referrals/referrals-table.tsx");
    const cards = table.slice(table.indexOf("function ReferralCards"));
    // A referral has no photo, so the card shows initials (PLAT-12).
    expect(cards).toContain('<PersonAvatar name={fullName(r)} photoId={null} size="lg" label={false}');
    expect(cards).toContain('<Card className="row-link-host w-full">');
    expect(cards).toContain('className="row-link min-w-0 truncate font-semibold"');
    for (const fact of ["personBadge(r, lang)", "w.serviceAge(", "<Standing r={r} today={today} />", "received(r.receivedAt, today, lang)", "terms.referralSource[r.source]", "r.coordinator.name", "r.coordinator.phone"]) {
      expect(cards).toContain(fact);
    }
    expect(cards).toContain("@2xl:grid-cols-2 @5xl:grid-cols-3");
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).clients.referrals;
      expect(staffWords(lang).shared.index.withCount(w.lateDue, 3)).toMatch(/\(3\)$/);
      expect(w.noneLate.length).toBeGreaterThan(0);
    }
  });

  it("REF-05 D-62 shows every status as the same short badge", () => {
    for (const lang of ["en", "es"] as const) {
      for (const word of Object.values(terms(lang).referralStatus)) expect(word.split(" ").length).toBeLessThanOrEqual(2);
    }
  });
});

describe("one referral (D-117)", () => {
  it("REF-05 says what happened in plain words, and never calls a message a talk", () => {
    const w = staffWords("en").clients.referrals.event;
    const say = (e: Partial<ReferralEvent>) => eventText(event(e), "form", "en");
    expect(say({})).toBe(w.form);
    expect(say({ kind: "contact", how: "phone", who: "coordinator", reached: true })).toBe(w.talked.coordinator);
    expect(say({ kind: "contact", how: "phone", who: "coordinator", reached: false })).toBe(w.message.coordinator);
    expect(say({ kind: "contact", how: "email", who: "coordinator", reached: true })).toBe(w.answered);
    expect(say({ kind: "contact", how: "email", who: "guardian", reached: false })).toBe(w.wrote.guardian);
    expect(say({ kind: "email", status: "declined", reached: false })).toBe(w.notTold);
    // Before D-117 a contact was a status.
    expect(say({ status: "contacted" })).toBe(w.contacted);
  });

  it("REF-05 keeps asking for a call until someone reaches the coordinator after an email that did not go out", () => {
    const failed = event({ kind: "email", status: "declined", reached: false });
    expect(emailFailed({ events: [event({}), failed] })).toBe(true);
    expect(emailFailed({ events: [failed, event({ kind: "contact", how: "phone", who: "coordinator", reached: true })] })).toBe(false);
    expect(emailFailed({ events: [event({ kind: "email", reached: true })] })).toBe(false);
  });

  it("REF-05 names the next step with its day, also when the day is past", () => {
    const next = (on: string) => nextLine({ step: "call_back", on, staff: null }, TODAY, "en");
    expect(next("2026-12-22")).toBe("Next: Call the coordinator, on Tue, Dec 22");
    expect(new Set([next("2026-12-22"), next(TODAY), next("2026-12-18")]).size).toBe(3);
  });

  it("CLIENT-01 PLAT-04 keeps the person's name out of the page title and the address", () => {
    const page = read("app/referrals/[id]/page.tsx");
    const title = page.slice(page.indexOf("export async function generateMetadata"), page.indexOf("/**", page.indexOf("export async function generateMetadata")));
    expect(title).not.toMatch(/fullName|firstName|lastName/);
  });
});
