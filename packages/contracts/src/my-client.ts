// The consultant app's individuals (VISIT-15, VISIT-23): the list, and one
// person's page in five tabs. Only what the field needs: the age and never the
// birth date, and no authorization numbers.
import type { ClientContact, ClientDiagnosis, ClientService, CaseRole, FacilityType, Goal, GoalChange, GoalPoint, Language, LocalTime, PlanStep, PlanType, ServiceUnit, VisitSummary } from "./index.ts";
import type { LastNote } from "./visit-context.ts";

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
  service: { name: string; unit: ServiceUnit; left: number; authorized: number } | null;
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

/** The person's page, under its header. "overview" is the page itself; each other one adds its name to the address. */
export const MY_CLIENT_TABS = ["overview", "goals", "plans", "visits", "profile"] as const;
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
  /** APPR-03: the reader's newest note about this person that was sent back, with the reviewer's words. */
  sentBack: { visitId: string; start: LocalTime; by: string | null; words: string | null } | null;
  /** VISIT-20: the newest submitted note by anyone on the team; null for a role that does not read whole notes. */
  lastNote: LastNote | null;
  /** What is left on each open authorization, the one that ends first on top. */
  units: Array<{ service: string; unit: ServiceUnit; left: number; authorized: number; endDate: string }>;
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
  changes: Pick<GoalChange, "on" | "kind">[];
}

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

/** ?who= on the visits and notes of a person: everyone on the team, or the reader alone. */
export const NOTE_WRITERS = ["everyone", "mine"] as const;
export type NoteWriter = (typeof NOTE_WRITERS)[number];

/** One visit that is over, with what was written about it. */
export interface MyClientPastVisit {
  id: string;
  start: LocalTime;
  status: VisitSummary["status"];
  /** Check-in to check-out; null when the visit has no times. */
  minutes: number | null;
  staff: string;
  mine: boolean;
  /** D-146: its service in full, the billable units and what was done, from its service log. */
  service: { name: string; unit: ServiceUnit };
  units: number | null;
  servicesPerformed: string | null;
  /** Its submitted note, which anyone on the team opens; null when there is none. */
  noteId: string | null;
  /** The start of the submitted note's longest answer. */
  words: string | null;
  /** APPR-03: what the reviewer wrote, on the reader's own note that was sent back. */
  sentBack: { by: string | null; words: string } | null;
}

/** GET /api/v1/me/clients/:id/visits?who=everyone|mine. */
export interface MyClientVisits {
  today: string;
  /** The team's next visits, soonest first. `mine`: only these open. */
  coming: { id: string; start: LocalTime; end: LocalTime; service: string; staff: string; mine: boolean; underWay: boolean; late: boolean }[];
  /** The last visits with a submitted note, and the reader's own without one. Newest first. Empty for a role that does not read whole notes. */
  past: MyClientPastVisit[];
  /** How many submitted notes there are, notes with no visit too, for the whole list at /notes. */
  notes: number;
  /** CLIENT-05: the BCBA and everyone on the team now but the reader, with their work phone. */
  team: { id: string; name: string; role: CaseRole; phone: string | null }[];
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
}
