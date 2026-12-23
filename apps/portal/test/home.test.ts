// PORTAL-02 PORTAL-03 PORTAL-04 (D-132): what the portal's Home puts in To do and under its title.
import { describe, expect, it } from "vitest";
import type { PortalCourse, PortalHome, PortalLesson } from "@tendline/contracts";
import { portalWords } from "@tendline/i18n";
import { TODO_ALL, homeJobs, homesLine, residentRows } from "@/lib/home";

const en = portalWords("en");
const es = portalWords("es");

const lesson = (id: string, title: string, state: PortalLesson["state"]): PortalLesson => ({
  id,
  position: 1,
  kind: "page",
  title: { en: title, es: title },
  summary: null,
  minutes: 5,
  captions: [],
  body: null,
  questions: [],
  state,
  doneOn: null,
});

const course = (id: string, done: number, completedOn: string | null = null): PortalCourse => ({
  enrollmentId: id,
  title: { en: "Calm days at home", es: "Días tranquilos en casa" },
  summary: null,
  client: null,
  assignedOn: "2026-12-01",
  lessons: [lesson("l1", "What a plan is", done ? "done" : "open"), lesson("l2", "Calm-down steps", done ? "open" : "locked")],
  done,
  completedOn,
});

const home = (over: Partial<PortalHome> = {}): PortalHome => ({
  me: { name: "Rosa Sample", email: "rosa@example.test", language: null, clients: [{ id: "c1", name: "Adrian Sample", relationship: "parent" }], facility: false, training: true, houseManager: false, toSign: 1 },
  toSign: [{ planId: "p1", title: "Crisis Plan", version: 2, client: { id: "c1", name: "Adrian Sample", relationship: "parent" }, sentOn: "2026-12-20", requestedBy: "Dana Example", signBy: null }],
  nextVisits: [],
  recentVisits: [],
  team: [],
  training: [course("e1", 1), course("e2", 0), course("e3", 2, "2026-12-10")],
  plans: [],
  homes: [],
  today: "2026-12-22",
  houseTraining: null,
  onShift: null,
  ...over,
});

describe("Home's To do (D-132)", () => {
  it("PORTAL-03 PORTAL-04 plans to sign come first, then each course still to finish, each with one short button", () => {
    const jobs = homeJobs(home(), "en", en);
    expect(jobs.map((j) => [j.kind, j.button, j.href])).toEqual([
      ["sign", "Review and sign", "/plans/p1"],
      ["course", "Continue", "/training/e1?lesson=l2"],
      ["course", "Start", "/training/e2?lesson=l1"],
    ]);
    expect(jobs[0]!.what).toBe("Sign the Crisis Plan");
    expect(jobs[0]!.why).toContain("Requested by Dana Example");
    expect(jobs[1]!.why).toBe("1 of 2 done · Next: Calm-down steps");
  });

  it("PORTAL-03 a plan's job names the client only when the person has more than one", () => {
    const two = home({ me: { ...home().me, clients: [...home().me.clients, { id: "c2", name: "Bea Sample", relationship: "parent" }] } });
    expect(homeJobs(two, "en", en)[0]!.what).toBe("Sign the Crisis Plan · Adrian Sample");
  });

  it("PORTAL-04 the course words are Spanish in Spanish", () => {
    const jobs = homeJobs(home(), "es", es);
    expect(jobs.slice(1).map((j) => j.button)).toEqual(["Continuar", "Empezar"]);
    expect(jobs[1]!.what).toBe("Días tranquilos en casa");
    expect(jobs[1]!.why).toContain("Siguiente: Calm-down steps");
  });

  it("PORTAL-02 nothing to do leaves To do empty, so it says so in one line", () => {
    expect(homeJobs(home({ toSign: [], training: [] }), "en", en)).toEqual([]);
    expect(en.homeParts.nothing).toBe("Nothing to do. You are up to date.");
  });

  it("PORTAL-02 See all opens Home with every job shown, since plans and courses live on two lists", () => {
    expect(TODO_ALL).toBe("/?todo=all");
    const many = home({ toSign: Array.from({ length: 6 }, (_, i) => ({ ...home().toSign[0]!, planId: `p${i}` })) });
    expect(homeJobs(many, "en", en)).toHaveLength(8);
  });
});

describe("a facility's Home (D-132)", () => {
  const facility = home({
    me: { ...home().me, facility: true, clients: [{ id: "c1", name: "K.B.", relationship: "facility" }, { id: "c2", name: "M.R.", relationship: "facility" }] },
    homes: [{ id: "h1", name: "Sunrise Group Home", residents: 2 }],
    plans: [
      { clientId: "c1", planId: "p1", title: "Crisis Prevention & Intervention Plan", version: 3, finalOn: "2026-12-20" },
      { clientId: "c1", planId: "p2", title: "De-escalation Plan", version: 1, finalOn: "2026-10-01" },
    ],
  });

  it("PORTAL-02 the line under the title names the home and how many residents", () => {
    expect(homesLine(facility, "en", en)).toBe("Sunrise Group Home · 2 residents");
  });

  it("PORTAL-02 a resident's row opens the plan that matters most, says +1 more and Updated, and the next visit", () => {
    const [kb, mr] = residentRows(facility, "en", en);
    expect(kb).toMatchObject({ who: "K.B.", planId: "p1", fresh: true, line: "Crisis Prevention & Intervention Plan +1 more · Next visit: Not booked yet" });
    expect(mr).toMatchObject({ who: "M.R.", planId: null, fresh: false, line: "No final plan yet · Next visit: Not booked yet" });
  });
});
