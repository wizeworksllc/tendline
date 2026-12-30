// The consultant app's individuals (VISIT-15, VISIT-23): the list, and one
// person's page in its tabs. Only what the field needs: the age and never the
// birth date, and no authorization numbers.
import type { ClientContact, ClientDiagnosis, ClientService, CaseRole, FacilityType, Goal, GoalChange, GoalPoint, Language, LocalTime, PlanStep, PlanType, ServiceLogLocation, ServiceUnit, UnitsPeriod, VisitLocation, VisitSummary } from "./index.ts";
import type { IncidentSort } from "./incidents.ts";

/**
 * GET /api/v1/me/clients (VISIT-15): the consultant's own clients, the ones
 * they are on the team of or have a visit with from 30 days ago on.
 */
export interface MyClientRow {
  id: string;
  firstName: string;
  lastName: string;
  city: string | null;
  facility: string | null;
  /** A final plan with crisis steps on the card. */
  plan: boolean;
  /** AUTH-03: the open authorization that ends first, and what is left on it; null with none open. */
  /** `authorized` is the approved units, what the consultant works to (D-178). */
  service: { name: string; unit: ServiceUnit; left: number; authorized: number; unitsPeriod: UnitsPeriod } | null;
  /** Their BCBA's name; null when nobody is assigned. */
  bcba: string | null;
  /** The next visit with this person, not cancelled. */
  nextVisit: LocalTime | null;
}

/**
 * VISIT-15, D-131, D-159: the consultant's Individuals list in the address. show: one of MY_CLIENT_SHOWS; sort: one
 * of MY_CLIENT_SORTS; view: "cards"; size; page. Search words never go here.
 */
export const MY_CLIENT_LIST_QUERY = ["show", "sort", "view", "size", "page"] as const;
export const MY_CLIENT_SORTS = ["name", "next", "left", "bcba"] as const;
export type MyClientSort = (typeof MY_CLIENT_SORTS)[number];
/** The Show filter: no crisis plan on the card, or no visit booked. */
export const MY_CLIENT_SHOWS = ["no_plan", "no_visit"] as const;
export type MyClientShow = (typeof MY_CLIENT_SHOWS)[number];

/** The list, and the agency's today to show the next visit against. */
export interface MyClientList {
  items: MyClientRow[];
  today: string;
}

/** D-161: the person's page, under its header. "overview" is the page itself; each other one adds its name to the address. */
export const MY_CLIENT_TABS = ["overview", "service-logs", "notes", "goals", "plans", "incidents", "profile"] as const;
export type MyClientTab = (typeof MY_CLIENT_TABS)[number];

/** A place with an address. The point is for the small map drawn in the app; null until geocoded. */
export interface MyClientPlace {
  addressLine: string | null;
  city: string | null;
  zip: string | null;
  point: { lat: number; lng: number } | null;
}

/** GET /api/v1/me/clients/:id: the header and the Overview tab. Audited as a view. */
export interface MyClient {
  /** The reader's today, to show visit times against. */
  today: string;
  client: { id: string; firstName: string; lastName: string };
  /** For the header. The age, never the birth date; center: the Regional Center's short name. */
  age: number;
  center: string;
  language: Language;
  /** D-161: how many rows each tab lists. null: the reader's role does not read them, so there is no tab. serviceLogs: the reader's own. */
  counts: { serviceLogs: number; notes: number | null; goals: number | null; plans: number | null; incidents: number };
  /** The service of the open authorization that ends first; null with none open. */
  service: string | null;
  /** The home on file. It never goes to a map app. */
  home: MyClientPlace;
  /** The group home, day program or other partner they are at. A business, so its address may go to a map app. */
  facility: ({ id: string; name: string; type: FacilityType; phone: string | null } & MyClientPlace) | null;
  /** Who to call: the people who speak for the client, and others with a release that has not ended. */
  contacts: Array<Pick<ClientContact, "id" | "name" | "relationship" | "detail" | "phone" | "language" | "contactBy" | "releaseExpiresOn">>;
  /** CRISIS-01: the client's BCBA and their work phone; null when nobody is assigned. */
  bcba: { name: string; phone: string | null } | null;
  /** The Service Coordinator at the Regional Center; null when none is on file. */
  coordinator: { name: string; phone: string | null } | null;
  /** The most important final plan that prints crisis steps; null when there is none. */
  crisisPlanId: string | null;
  /**
   * The reader's next visit with this person, or the one under way. A visit today that is not done yet counts, even
   * after its booked end. `first`: nobody has visited this person before. `facility`: where it is, when it is at one.
   */
  next: { visit: VisitSummary; facility: string | null; first: boolean } | null;
  /** What is left on each open authorization, the one that ends first on top: this month's when they are for each month (D-177). */
  units: Array<{ service: string; unit: ServiceUnit; left: number; authorized: number; unitsPeriod: UnitsPeriod; endDate: string }>;
}

/** How far back a goal's values go on the page. */
export const MY_CLIENT_GOAL_MONTHS = 6;

/** One goal with its values over the last MY_CLIENT_GOAL_MONTHS months, oldest first. */
export interface MyClientGoal extends Pick<Goal, "id" | "name" | "measure" | "method" | "target" | "direction"> {
  status: "active" | "met";
  /** Where the chart starts: the day it was added or first measured, never more than the months above ago. */
  from: string;
  metOn: string | null;
  /** `noteId`: the visit's submitted note, so it opens; null when there is none. */
  points: (GoalPoint & { noteId: string | null })[];
  /** The last values met the target as often as the goal asks: the same rule as the office. */
  reached: boolean;
  changes: Pick<GoalChange, "on" | "kind">[];
}

/** D-161: what the Goals and Plans tabs sort by. Goals start with the ones not reached yet. */
export const MY_CLIENT_GOAL_SORTS = ["name", "last", "state"] as const;
export type MyClientGoalSort = (typeof MY_CLIENT_GOAL_SORTS)[number];
/** D-161: what the coming visits sort by, and whose they are. */
export const MY_CLIENT_COMING_SORTS = ["when", "service", "who", "where"] as const;
export type MyClientComingSort = (typeof MY_CLIENT_COMING_SORTS)[number];
export const MY_CLIENT_PLAN_SORTS = ["title", "state"] as const;
export type MyClientPlanSort = (typeof MY_CLIENT_PLAN_SORTS)[number];
/** Where a plan's version stands, the one to follow first. */
export const MY_CLIENT_PLAN_STAGES = ["current", "signing", "draft"] as const;
/** The goals the page shows and counts; a paused one is the office's. */
export const MY_CLIENT_GOALS_SHOWN = ["active", "met"] as const;
/** What one individual's incidents sort by: the page says whose they are. */
export const MY_CLIENT_INCIDENT_SORTS = ["when", "kind", "state"] as const satisfies readonly IncidentSort[];

/** GET /api/v1/me/clients/:id/goals: active goals first, then met ones. A paused goal is not shown. */
export interface MyClientGoals {
  today: string;
  items: MyClientGoal[];
}

/** One final plan. */
export interface MyClientPlan {
  id: string;
  type: PlanType;
  title: string;
  version: number;
  finalOn: string | null;
  /** The plan's first steps section; empty for a plan or a report without steps. */
  steps: PlanStep[];
}

/** GET /api/v1/me/clients/:id/plans: what is in use, the most important type first, and what is being written. */
export interface MyClientPlans {
  items: MyClientPlan[];
  /** A version being written or signed. `inUse` is the final version to follow until then; null when it is the first. */
  coming: { id: string; title: string; version: number; stage: "draft" | "signing"; by: string | null; inUse: number | null }[];
}

/** ?who= on the notes of a person: everyone on the team, or the reader alone. */
export const NOTE_WRITERS = ["everyone", "mine"] as const;
export type NoteWriter = (typeof NOTE_WRITERS)[number];

/** D-161: GET /api/v1/me/clients/:id/visits: the team's visits still to come or under way, soonest first. What is over is in the reader's service logs and the team's notes. */
export interface MyClientVisits {
  today: string;
  /** `mine`: only these open. facility: where it is, when it is at one. */
  coming: { id: string; start: LocalTime; end: LocalTime; service: string; staff: string; mine: boolean; location: VisitLocation; serviceLogLocation: ServiceLogLocation | null; underWay: boolean; late: boolean }[];
}

/** GET /api/v1/me/clients/:id/profile (CLIENT-09): who the person is. The age, never the birth date. */
export interface MyClientProfile {
  firstName: string;
  lastName: string;
  preferredName: string | null;
  age: number;
  language: Language;
  uci: string | null;
  /** Null for a role that does not read them (D-89). */
  diagnoses: ClientDiagnosis[] | null;
  /** The community places saved from visits. */
  places: string[];
  /** `open`: it is on the reader's own list, so its page opens (VISIT-18). */
  center: { id: string; name: string; open: boolean };
  services: ClientService[];
  /** `open`: the same for the facility. */
  facilityOpen: boolean;
  /** CLIENT-05: the BCBA and everyone on the team now but the reader, with their work phone. */
  team: { id: string; name: string; role: CaseRole; phone: string | null }[];
}
