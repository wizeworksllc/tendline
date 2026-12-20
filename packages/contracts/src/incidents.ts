// Incidents and corrective actions (QA-01 to QA-04, D-76). The words for each
// value are in @tendline/i18n; these are the codes stored.
import type { LocalTime, VisitLocation } from "./index.ts";
import type { TaskClient, TaskState } from "./tasks.ts";

/** QA-01: the kinds every agency starts with. The agency hides any and adds its own (Settings: Incident kinds). */
export const INCIDENT_KIND_DEFAULTS = ["injury", "restraint", "police", "hospital", "property_damage", "medication", "complaint", "other"] as const;
export type IncidentKindCode = (typeof INCIDENT_KIND_DEFAULTS)[number];

/** QA-02: waiting for review, reviewed, every one the reader sees, and the ones the reader reported. */
export const INCIDENT_VIEWS = ["waiting", "reviewed", "all", "mine"] as const;
export type IncidentView = (typeof INCIDENT_VIEWS)[number];

/** The consultant app's two tabs (D-100): what still waits, and what was reviewed. */
export const FIELD_INCIDENT_TABS = ["waiting", "reviewed"] as const satisfies readonly IncidentView[];
export type FieldIncidentTab = (typeof FIELD_INCIDENT_TABS)[number];

/** The answers a report cannot be sent without, in the form's order (D-100). */
export const INCIDENT_ANSWERS = ["place", "kind", "what", "hurt", "injuries"] as const;
export type IncidentAnswer = (typeof INCIDENT_ANSWERS)[number];

export const INCIDENT_PAGE_SIZE = 50;
export const INCIDENT_MAX = { place: 200, what: 4000, injuries: 2000, actionTaken: 2000, reviewNote: 2000, kindName: 60, staff: 20 } as const;

/** One of the agency's incident kinds. A default has a code and the screens' words; one the agency added has its own name. */
export interface IncidentKind {
  id: string;
  code: IncidentKindCode | null;
  name: { en: string; es: string | null } | null;
  active: boolean;
}

/** QA-03: a corrective action. It is a task, so it is done from the task too. */
export interface CorrectiveAction {
  /** The task's ID. */
  id: string;
  what: string;
  assignee: { id: string; name: string };
  dueOn: string;
  state: TaskState;
  done: { at: LocalTime; by: string | null; note: string } | null;
  /** The reader holds it. */
  yours: boolean;
  can: { finish: boolean; remove: boolean };
}

/** QA-01, QA-02: one incident. */
export interface Incident {
  id: string;
  occurredAt: LocalTime;
  place: string;
  kind: IncidentKind;
  /** Null when it names no client, or one the reader cannot see. */
  client: TaskClient | null;
  /** True when it names a client this reader cannot see. */
  clientHidden: boolean;
  staff: { id: string; name: string }[];
  whatHappened: string;
  injuries: string;
  actionTaken: string;
  reportedBy: { id: string; name: string };
  reportedAt: LocalTime;
  /** The reader reported it. */
  mine: boolean;
  review: { at: LocalTime; by: string | null; note: string } | null;
  /** The reporter's supervisor, who reviews it with the office; null when they have none. */
  supervisor: { id: string; name: string } | null;
  actions: CorrectiveAction[];
  /** edit: the reporter or the office, until it is reviewed. review: Owner, Operations or the reporter's supervisor, not the reporter. */
  can: { edit: boolean; review: boolean; act: boolean };
}

/** A row on the incidents list. */
export interface IncidentRow {
  id: string;
  occurredAt: LocalTime;
  kind: IncidentKind;
  client: TaskClient | null;
  clientHidden: boolean;
  reportedBy: { id: string; name: string };
  reviewed: boolean;
  /** Corrective actions not done yet. */
  openActions: number;
  /** The reader reported it. */
  mine: boolean;
  /** The reader's own corrective action on it that is not done, the soonest due. */
  myAction: { dueOn: string; state: TaskState } | null;
}

export interface IncidentList {
  items: IncidentRow[];
  counts: Record<IncidentView, number>;
  page: number;
  pages: number;
  /** The reader reviews incidents (Owner, Operations, or a supervisor of anyone). */
  reviews: boolean;
  /** Corrective actions the reader holds and has not done, on the incidents in scope. */
  myActions: number;
}

/** POST /api/v1/incidents, and PATCH (the fields sent change). occurredOn and occurredTime are on the agency's clock. */
export interface IncidentInput {
  occurredOn: string;
  occurredTime: string;
  place: string;
  kindId: string;
  clientId?: string | null;
  staffIds?: string[];
  whatHappened: string;
  injuries?: string;
  actionTaken?: string;
}

/** POST /api/v1/incidents/{id}/review. */
export interface IncidentReviewInput {
  note?: string;
}

/** POST /api/v1/incidents/{id}/actions. */
export interface CorrectiveActionInput {
  what: string;
  assigneeId: string;
  dueOn: string;
}

/** GET /api/v1/incidents/options: the active kinds, active staff, and the clients the reader may name. */
export interface IncidentOptions {
  /** The reader's now, for the form's first day and time. */
  now: LocalTime;
  kinds: IncidentKind[];
  people: { id: string; name: string }[];
  clients: { id: string; firstName: string; lastName: string }[];
  /** The reader's supervisor, who reviews the report with the office. */
  supervisor: { id: string; name: string } | null;
  /** The visit or facility session the reader is checked into, to start the report from: who and where. */
  underWay: { clientId: string | null; location: VisitLocation; facility: string | null } | null;
}

/** POST /api/v1/settings/incident-kinds, and PATCH (the fields sent change). */
export interface IncidentKindInput {
  nameEn?: string;
  nameEs?: string | null;
  active?: boolean;
}

/** QA-03: Owner and Operations, on Today: corrective actions past their due day. */
export interface IncidentCounts {
  waiting: number;
  overdueActions: number;
}

/** QA-04: incidents by kind for the last REPORT_MONTHS months, and the open corrective actions. */
export interface IncidentsReport {
  today: string;
  /** Oldest first, "YYYY-MM". */
  months: string[];
  rows: { kind: IncidentKind; counts: number[]; total: number }[];
  totals: number[];
  actions: {
    id: string;
    incidentId: string;
    occurredOn: string;
    kind: IncidentKind;
    /** "A.S.", or null when the incident names no client. The export carries initials only. */
    initials: string | null;
    /** CLIENT-01: in full for Owner, Operations, or the client's own BCBA or team; else initials. Null when it names no client. */
    client: string | null;
    what: string;
    assignee: string;
    dueOn: string;
    overdue: boolean;
  }[];
}
