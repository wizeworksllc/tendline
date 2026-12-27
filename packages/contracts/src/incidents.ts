// Incidents and corrective actions (QA-01 to QA-04, D-76). The words for each
// value are in @tendline/i18n; these are the codes stored.
import type { LocalTime, VisitLocation } from "./index.ts";
import type { TaskClient, TaskState } from "./tasks.ts";

/** QA-01: the kinds every agency starts with. The agency hides any and adds its own (Settings: Incident kinds). */
export const INCIDENT_KIND_DEFAULTS = ["injury", "restraint", "police", "hospital", "property_damage", "medication", "complaint", "other"] as const;
export type IncidentKindCode = (typeof INCIDENT_KIND_DEFAULTS)[number];

/** QA-02: waiting for review, reviewed, every one the reader sees, and the ones the reader reported. */
export const INCIDENT_VIEWS = ["all", "waiting", "reviewed", "mine"] as const;
export type IncidentView = (typeof INCIDENT_VIEWS)[number];

/** The consultant app's two tabs (D-100): what still waits, and what was reviewed. */
export const FIELD_INCIDENT_TABS = ["all", "waiting", "reviewed"] as const satisfies readonly IncidentView[];
export type FieldIncidentTab = (typeof FIELD_INCIDENT_TABS)[number];

/** The answers a report cannot be sent without, in the form's order (D-100). */
export const INCIDENT_ANSWERS = ["place", "kind", "what", "hurt", "injuries", "sir"] as const;
export type IncidentAnswer = (typeof INCIDENT_ANSWERS)[number];

export const INCIDENT_PAGE_SIZE = 50;

/** D-159: ?sort= of the incidents: what happened, when, whose, who reported it, and reviewed or not. */
export const INCIDENT_SORTS = ["kind", "when", "client", "reporter", "state"] as const;
export type IncidentSort = (typeof INCIDENT_SORTS)[number];
/** Waiting starts with the oldest, the others with the newest. */
export const incidentSortStart = (view: IncidentView): string => (view === "waiting" ? "when" : "-when");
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
  /** D-102: the answers to "Did any of these happen?"; empty is "None of these", null a report from before the question. */
  sirAnswers: SirAnswer[] | null;
  /** D-102: its special report. Null for anyone but the office, or when there is none. */
  special: SpecialReport | null;
  /** edit: the reporter or the office, until it is reviewed. review: Owner, Operations or the reporter's supervisor, not the reporter. special: the office may start a special report (it names an individual and has none). */
  can: { edit: boolean; review: boolean; act: boolean; special: boolean };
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
  /** D-102: special reports still due; null for anyone but the office. */
  specialDue: number | null;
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
  /** D-102: required on a new report; empty is "None of these". */
  sirAnswers?: SirAnswer[];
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

// ---- Special incident reports to a Regional Center (QA-05, QA-06, D-102) ----

/** "Did any of these happen?" on an incident report. None ticked is "None of these". */
export const SIR_ANSWERS = ["police", "hospital", "treated", "medication", "missing", "abuse"] as const;
export type SirAnswer = (typeof SIR_ANSWERS)[number];

/** To confirm (flagged by the report), confirmed by the office, not needed (with a reason), or withdrawn after it was sent. */
export const SPECIAL_REPORT_STATES = ["to_confirm", "confirmed", "not_needed", "withdrawn"] as const;
export type SpecialReportState = (typeof SPECIAL_REPORT_STATES)[number];

/** How a report, an update or a withdrawal went to the center. */
export const SIR_HOW = ["phone", "fax", "online", "other"] as const;
export type SirHow = (typeof SIR_HOW)[number];

/** Other agencies the office told: police, Adult or Child Protective Services, Community Care Licensing, the long-term care ombudsman, or another. */
export const SIR_AGENCIES = ["police", "aps", "cps", "ccl", "ombudsman", "other"] as const;
export type SirAgency = (typeof SIR_AGENCIES)[number];

/** Title 17 §54327: tell the center within 24 hours of learning of it, and send the written report within 48. */
export const SIR_HOURS = { first: 24, written: 48 } as const;
/** A report sent stays on the Special reports tab this long, for updates. */
export const SPECIAL_REPORT_SENT_DAYS = 30;
export const SIR_MAX = { reason: 1000, ref: 200, office: 200, number: 100, note: 2000 } as const;

/** The step the office takes next. */
export const SIR_NEXT = ["confirm", "first", "written", "updates", "none"] as const;
export type SirNext = (typeof SIR_NEXT)[number];

/** A Regional Center the report goes to, and where it takes reports. `case`: it manages the individual's case. `vendor`: it vendored the service. */
export interface SpecialReportCenter {
  id: string;
  name: string;
  shortName: string | null;
  roles: ("case" | "vendor")[];
  phone: string | null;
  fax: string | null;
  formUrl: string | null;
}

/** A report made: how, when, by whom, and who took it or its confirmation number. */
export interface SirSent {
  how: SirHow;
  at: LocalTime;
  by: { id: string; name: string };
  ref: string;
}

/** Another agency told, or an update after the written report. */
export interface SpecialReportEntry {
  id: string;
  kind: "agency" | "update";
  agency: SirAgency | null;
  office: string;
  how: SirHow | null;
  at: LocalTime;
  by: { id: string; name: string };
  number: string;
  note: string;
}

/** One incident's special report. Only the office (Owner, Operations) sees it. */
export interface SpecialReport {
  id: string;
  state: SpecialReportState;
  next: SirNext;
  /** When the office learned of it: the clocks start here. */
  learnedAt: LocalTime;
  /** The first report is due 24 hours after `learnedAt`, the written report 48. */
  firstDue: LocalTime;
  writtenDue: LocalTime;
  decided: { at: LocalTime; by: string | null; note: string } | null;
  first: SirSent | null;
  sent: (SirSent & { to: string[] }) | null;
  withdrawn: { at: LocalTime; by: string | null; reason: string; how: SirHow } | null;
  centers: SpecialReportCenter[];
  entries: SpecialReportEntry[];
  /** D-102 part 2: how many parts of the written report are answered. */
  written: { answered: number; total: number };
}

/** A row on the Special reports tab. */
export interface SpecialReportRow {
  id: string;
  incidentId: string;
  kind: IncidentKind;
  client: TaskClient | null;
  centers: string[];
  state: SpecialReportState;
  next: SirNext;
  /** When the next step is due; null once the written report is sent. */
  due: LocalTime | null;
  /** Minutes until `due`; below zero when it is late. */
  dueInMinutes: number | null;
  /** The written report went, or it was withdrawn. */
  closedAt: LocalTime | null;
}

/** GET /api/v1/special-reports: still due (the soonest first), and those sent or withdrawn in the last SPECIAL_REPORT_SENT_DAYS days. */
export interface SpecialReportList {
  now: LocalTime;
  due: SpecialReportRow[];
  sent: SpecialReportRow[];
}

/** POST /api/v1/special-reports/{id}/first and /sent. Day and time on the agency's clock. */
export interface SirSentInput {
  how: SirHow;
  on: string;
  time: string;
  byId: string;
  ref?: string;
  /** /sent only: the centers it went to. */
  sentTo?: string[];
}

/** POST /api/v1/special-reports/{id}/entries. */
export interface SpecialReportEntryInput {
  kind: "agency" | "update";
  agency?: SirAgency;
  office?: string;
  how?: SirHow;
  on: string;
  time: string;
  byId: string;
  number?: string;
  note?: string;
}

/** POST /api/v1/special-reports/{id}/withdraw. */
export interface SirWithdrawInput {
  reason: string;
  how: SirHow;
  on: string;
  time: string;
  byId: string;
}

// ---- D-102 part 2: the written report ----

/** What kind of special incident (Title 17 §54327). The first three count at any time; the rest while in the agency's care. */
export const SIR_KINDS = ["death", "crime", "reported", "missing", "abuse", "neglect", "injury", "medication", "hospital"] as const;
export type SirKind = (typeof SIR_KINDS)[number];
export const SIR_KINDS_ANY_TIME: readonly SirKind[] = ["death", "crime", "reported"];

/** Which serious injury, when the kind is a serious injury. */
export const SIR_INJURIES = ["cut", "puncture", "fracture", "dislocation", "bruise", "head", "peer", "pressure"] as const;
export type SirInjury = (typeof SIR_INJURIES)[number];

/** The parts of the written report, in the order the form and the checklist show them. */
export const SIR_PARTS = ["kind", "place", "what", "treatment", "witnesses", "actions", "agencies", "family"] as const;
export type SirPart = (typeof SIR_PARTS)[number];

export const SIR_WITNESSES_MAX = 10;
export const SIR_WRITTEN_MAX = { text: 4000, name: 120, contact: 200 } as const;

export interface SirWitness {
  name: string;
  /** A phone number or address. */
  contact: string;
}

/** The family member or representative told: a contact of the individual's, when, and by whom. */
export interface SirFamilyTold {
  contactId: string;
  on: string;
  time: string;
  byId: string;
}

/** The written report's answers. Until saved, they start from the incident. */
export interface SirWritten {
  kinds: SirKind[];
  injury: SirInjury | null;
  place: string;
  whatHappened: string;
  treatment: string;
  /** Other individuals served who were involved. */
  others: string;
  /** The alleged perpetrator, only when someone may have caused it. */
  perpetrator: string;
  witnesses: SirWitness[];
  /** No one saw it: the Witnesses part is answered. */
  noWitnesses: boolean;
  actions: string;
  family: SirFamilyTold | null;
  /** No family member or representative was told: the Family part is answered. */
  noFamily: boolean;
}

/** One answer to copy into a center's online form, in English, in the order Title 17 lists them. */
export interface SirCopyLine {
  name: string;
  value: string;
}

/** GET /api/v1/special-reports/{id}/written: the written report, for the office. */
export interface SirWrittenView {
  id: string;
  incidentId: string;
  state: SpecialReportState;
  writtenDue: LocalTime;
  sent: (SirSent & { to: string[] }) | null;
  centers: SpecialReportCenter[];
  /** Other agencies told, as recorded on the report. */
  agencies: SpecialReportEntry[];
  occurredAt: LocalTime;
  learnedAt: LocalTime;
  answers: SirWritten;
  /** The parts still to answer. */
  missing: SirPart[];
  /** Read from the agency's settings and the individual's record; changed there. */
  records: {
    agency: { name: string; address: string | null; phone: string | null };
    vendorNumbers: { center: string; number: string }[];
    client: { name: string; dob: string; uci: string | null; center: string };
    reportedBy: string;
  };
  contacts: { id: string; name: string; relationship: string }[];
  people: { id: string; name: string }[];
  /** The answers to copy, in English. */
  copy: SirCopyLine[];
  /** False once it was sent or withdrawn: it then stays as it was. */
  canEdit: boolean;
  now: LocalTime;
}

/** D-102: the parts of the written report still to answer. Agencies told is always answered: none is an answer. */
export function sirMissing(a: SirWritten): SirPart[] {
  const out: SirPart[] = [];
  if (!a.kinds.length || (a.kinds.includes("injury") && !a.injury)) out.push("kind");
  if (!a.place.trim()) out.push("place");
  if (!a.whatHappened.trim()) out.push("what");
  if (!a.treatment.trim()) out.push("treatment");
  if (!a.witnesses.length && !a.noWitnesses) out.push("witnesses");
  if (!a.actions.trim()) out.push("actions");
  if (!a.family && !a.noFamily) out.push("family");
  return out;
}
