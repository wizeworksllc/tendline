// PLAT-01: what each role may do, route by route. The capabilities and who has
// them are ROLE_ACCESS in @tendline/contracts (the same table as
// docs/01-product/roles-and-permissions.md). This file only says which
// capability each route needs. A route missing here is refused, so a new route
// can never skip the check.
//
// This is the first gate. Scopes such as a consultant seeing only their own
// clients are narrower still, and are applied where the rows are read.
import { ROLE_ACCESS, roleCan, type AccessLevel, type RoleCapability, type StaffRole } from "@tendline/contracts";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
/** "signed_in": every staff member, for their own things (their day, their badges, their sync). */
type Need = { cap: RoleCapability; level: AccessLevel; unscoped?: true } | "signed_in";
type Rule = [methods: Method[] | "*", path: RegExp, need: Need];

const READ: Method[] = ["GET"]; // slop-ok: HTTP methods
const WRITE: Method[] = ["POST", "PUT", "PATCH", "DELETE"]; // slop-ok: HTTP methods
const need = (cap: RoleCapability, level: AccessLevel): Need => ({ cap, level });
/** The level with no scope: the office, not "self". */
const needAll = (cap: RoleCapability, level: AccessLevel): Need => ({ cap, level, unscoped: true });
const ID = "[^/]+";
const p = (path: string) => new RegExp(`^(?:${path.replaceAll(":id", ID)})$`);

/** First match wins, so narrow paths come before the wide ones they sit under. */
const RULES: Rule[] = [ // slop-ok: the route table, not a value list
  // The person's own things.
  // DASH-05: report emails are for those who read reports.
  ["*", p("/me/report-schedules(/.*)?"), need("dashboards", "read")],
  ["*", p("/me(/.*)?"), "signed_in"],
  [READ, p("/ai/status"), "signed_in"],
  [["POST"], p("/ai/referral-extract"), need("referrals", "write")],
  [["POST"], p("/sync/batch"), "signed_in"],

  // PLAT-12: a photo opens for every staff member; a client's only for those who see the client (row-level security).
  [READ, p("/photos/:id"), "signed_in"],

  // Search reads client names.
  [READ, p("/search-index"), need("client_details", "read")],

  // VISIT-18 (D-91): who is assigned to a Regional Center or community partner. A person's own places are under /me.
  [READ, p("/place-assignments"), needAll("place_assignments", "read")],
  [WRITE, p("/place-assignments(/:id/end)?"), needAll("place_assignments", "write")],

  // PLAT-07 (D-114): Regional Centers for the office. The handler leaves out what the reader's roles do not see.
  [READ, p("/centers(/:id)?"), need("settings", "read")],
  // D-161: the lists behind two of its tabs. They need what the same lists elsewhere need, too.
  [READ, p("/centers/:id/authorizations"), needAll("authorizations", "read")],
  [READ, p("/centers/:id/invoices"), need("billing_worksheets", "read")],

  // AUTH-08 (D-171): every authorization in one list. The handler refuses a consultant, who reads units left only.
  [READ, p("/authorizations(/export|/:id)?"), need("authorizations", "read")],

  // VISIT-17 (D-111): Community partners for the office. The handler leaves out what the reader's roles do not see.
  [READ, p("/partners(/:id)?"), need("settings", "read")],
  [READ, p("/partners/:id/authorizations"), needAll("authorizations", "read")],

  // Clients and what hangs off them.
  [["POST"], p("/clients/search"), need("client_details", "read")],
  // A new client is intake, like accepting a referral: a BCBA edits their own clients but does not open records.
  [["POST"], p("/clients"), need("referrals", "write")],
  [WRITE, p("/clients/:id/authorizations(/.*)?"), need("authorizations", "write")],
  // AUTH-06: the renewal letter and its PDF are for those who write renewal requests.
  [READ, p("/clients/:id/authorizations/:id/(renewal-draft|renewal-requests/:id/file)"), need("authorizations", "write")],
  // What removing someone changes: only for those who can remove them. It names the contact.
  [READ, p("/clients/:id/(contacts|team)/:id/impact"), need("client_details", "write")],
  // CLIENT-09: billing and the crisis line do not read what a client is diagnosed with.
  [READ, p("/clients/:id/diagnoses"), need("diagnoses", "read")],
  [WRITE, p("/clients/:id/diagnoses(/.*)?"), need("diagnoses", "write")],
  [READ, p("/clients/:id/plans"), need("plans", "read")],
  // RPT-01: a client's report schedules.
  [READ, p("/clients/:id/report-deadlines"), need("report_deadlines", "read")],
  [WRITE, p("/clients/:id/report-deadlines"), need("report_deadlines", "write")],
  [WRITE, p("/report-deadlines/:id(/stop)?"), need("report_deadlines", "write")],
  // GOAL-01, GOAL-04, GOAL-05: a client's goals, a goal's chart, and the export.
  [READ, p("/clients/:id/goals(/csv|/pdf)?"), need("goals", "read")],
  [WRITE, p("/clients/:id/goals"), need("goals", "write")],
  [READ, p("/goals/:id"), need("goals", "read")],
  // GOAL-06: whether the family sees a goal is a change to the goal.
  [WRITE, p("/goals/:id(/status|/family)?"), need("goals", "write")],
  [READ, p("/clients(/.*)?"), need("client_details", "read")],
  [WRITE, p("/clients(/.*)?"), need("client_details", "write")],
  [READ, p("/documents/:id(/.*)?"), need("client_details", "read")],
  [WRITE, p("/documents/:id(/.*)?"), need("client_details", "write")],

  // Referrals.
  [READ, p("/referrals(/.*)?|/referral-files/:id"), need("referrals", "read")],
  // The list with the words typed in its search bar.
  [["POST"], p("/referrals/search"), need("referrals", "read")],
  [WRITE, p("/referrals(/.*)?"), need("referrals", "write")],
  // WEB-16: messages from the website go to the people who answer referrals.
  [READ, p("/website-messages"), need("referrals", "read")],
  [["POST"], p("/website-messages/search"), need("referrals", "read")],
  [READ, p("/website-messages/:id"), need("referrals", "read")],
  [WRITE, p("/website-messages/:id"), need("referrals", "write")],

  // Visits: booking, the visit itself, notes, data, review.
  [["POST"], p("/visits/:id/(check-in|check-out)"), need("check_in", "write")],
  // D-164: the consultant on their own visit, and the office on any it sees.
  [["PUT"], p("/visits/:id/mileage"), need("schedule", "write")],
  [["POST", "PUT", "DELETE"], p("/visits/:id/expenses(/:id)?"), need("schedule", "write")],
  [READ, p("/expenses/:id/receipt"), need("schedule", "read")],
  [["PUT"], p("/visits/:id/behavior"), need("behavior_data", "write")],
  // GOAL-02: goal data is taken like behavior data, by the consultant on the visit.
  [["PUT"], p("/visits/:id/goals"), need("behavior_data", "write")],
  [READ, p("/visits/:id/note"), need("individual_notes", "read")],
  // D-128: the service log is the visit, submitted by the consultant who checked in and out. Its PDF (VISIT-16) is read like the visit.
  // D-170: the office submits one whose times were typed (the handler checks).
  [READ, p("/visits/:id/submit/impact"), need("schedule", "write")],
  [["POST"], p("/visits/:id/submit"), need("schedule", "write")],
  // VISIT-26: the service log's location is the consultant's to say.
  [["GET", "PUT"], p("/visits/:id/service-log/location"), need("check_in", "write")],
  // VISIT-27: and so are its words.
  [["PUT"], p("/visits/:id/service-log/details"), need("check_in", "write")],
  // GOAL-03: the goal data taken in a visit.
  [READ, p("/visits/:id/goals"), need("goals", "read")],
  [["POST"], p("/visits/:id/note/check"), need("individual_notes", "read")],
  [["POST"], p("/visits/:id/note/voice"), need("individual_notes", "write")],
  [WRITE, p("/visits/:id/note(/submit)?"), need("individual_notes", "write")],
  // VISIT-24, VISIT-25: a note by its own ID, with no visit or under one: its writer's.
  [READ, p("/notes(/:id)?"), need("individual_notes", "read")],
  // D-169: a search by words typed only reads.
  [["POST"], p("/notes/search"), need("individual_notes", "read")],
  [WRITE, p("/notes/:id(/submit|/addenda)?"), need("individual_notes", "write")],
  [["POST"], p("/visits/:id/(approve|send-back|reopen|save-place)"), need("approve_visits", "approve")],
  // D-146: the agency's service logs, read by those who book for others (the handler checks); deciding stays with the approvers above.
  [READ, p("/approvals(/attention)?"), need("schedule", "read")],
  [["POST"], p("/approvals/(search|list)"), need("schedule", "read")],
  // VISIT-31: the agency's usage by month, for the same people (the handler checks). Units, never money.
  [READ, p("/usage(/:id)?"), need("schedule", "read")],
  [READ, p("/visits(/list)?/export"), need("dashboards", "read")],
  [READ, p("/visits(/.*)?"), need("schedule", "read")],
  [WRITE, p("/visits(/.*)?"), need("schedule", "write")],

  // VISIT-10: sessions at a facility. The office books them; the person booked checks in and out.
  [["POST"], p("/facility-sessions/:id/(check-in|check-out)"), need("check_in", "write")],
  // D-175: and changes the miles they drove to it.
  [["PUT"], p("/facility-sessions/:id/mileage"), need("check_in", "write")],
  [READ, p("/facility-sessions(/.*)?"), need("schedule", "read")],
  [WRITE, p("/facility-sessions(/.*)?"), need("settings", "write")],

  // Plans and their signatures.
  [READ, p("/plan-templates"), need("plans", "read")],
  // CLIENT-02: a staff signer signs for themselves with plans read; the handler refuses anyone else's line without signatures write.
  [["POST"], p("/plans/:id/signers/:id/sign"), need("plans", "read")],
  [WRITE, p("/plans/:id/(signers|send|draft)"), need("signatures", "write")],
  [READ, p("/plans(/.*)?"), need("plans", "read")],
  [WRITE, p("/plans(/.*)?"), need("plans", "write")],

  // Crisis line. The roster is the office's to set.
  [["PUT"], p("/on-call"), need("staff_records", "write")],
  [READ, p("/on-call|/crisis-calls|/crisis-clients(/.*)?"), need("crisis_log", "read")],
  [WRITE, p("/crisis-calls(/.*)?"), need("crisis_log", "write")],
  // CRISIS-06: the calls from the phone line waiting to be logged.
  [READ, p("/phone-calls(/.*)?"), need("crisis_log", "write")],

  // TASK-01 to TASK-04: everyone works their own tasks; the handler keeps "All tasks" to Owner and Operations.
  [READ, p("/tasks(/.*)?"), need("tasks", "read")],
  // CONTENT-10: anyone who reads News and library asks the office; the handler lets only Owner and Operations answer.
  ["*", p("/questions(/.*)?"), need("content", "read")],
  // MSG-01 to MSG-04: everyone writes to colleagues; row-level security keeps each conversation to its people.
  [READ, p("/conversations(/.*)?"), need("staff_messages", "read")],
  [WRITE, p("/conversations(/.*)?"), need("staff_messages", "write")],
  // The list with the words typed in its search bar.
  [["POST"], p("/tasks/search"), need("tasks", "read")],
  [WRITE, p("/tasks(/.*)?"), need("tasks", "write")],
  // QA-01 to QA-03: everyone reports and reads what row-level security lets them; the handler lets only
  // those who review an incident review it and add corrective actions.
  [READ, p("/(incidents|incident-kinds)(/.*)?"), need("incidents", "read")],
  [WRITE, p("/incidents(/.*)?"), need("incidents", "write")],
  // QA-05, QA-06 (D-102): special incident reports are the office's; the route itself asks for Owner or Operations.
  [READ, p("/special-reports(/.*)?"), need("incidents", "approve")],
  [WRITE, p("/special-reports(/.*)?"), need("incidents", "approve")],

  // Billing.
  [READ, p("/billing(/.*)?"), need("billing_worksheets", "read")],
  [WRITE, p("/billing(/.*)?"), need("billing_worksheets", "write")],
  [READ, p("/private-pay(/.*)?"), need("billing_worksheets", "read")],
  [WRITE, p("/private-pay(/.*)?"), need("billing_worksheets", "write")],

  // Staff. Changing roles and invites are user management.
  [["POST"], p("/staff/:id/invite"), need("user_management", "write")],
  // STAFF-05: files on a staff record. The office only; each person reads their own under /me and through RLS.
  [READ, p("/staff/:id/documents"), need("staff_documents", "read")],
  [WRITE, p("/staff/:id/documents|/staff-documents/:id(/archive)?"), need("staff_documents", "write")],
  [READ, p("/staff-documents/:id/impact"), need("staff_documents", "write")],
  [READ, p("/staff-documents/:id/file"), "signed_in"],
  // STAFF-06: a person's lists are for the office; each person ticks their own (the handler checks which).
  ["*", p("/staff/:id/checklists(/.*)?"), needAll("onboarding", "write")],
  [["POST"], p("/checklist-items/:id/tick"), "signed_in"],
  // STAFF-07: every staff role finds a colleague.
  [READ, p("/directory"), need("staff_directory", "read")],
  // CONTENT-09: everyone reads the company calendar; Owner and Operations change its events.
  [READ, p("/calendar"), need("company_calendar", "read")],
  [WRITE, p("/calendar/events(/.*)?"), need("company_calendar", "write")],
  [READ, p("/staff(/.*)?|/credential-types"), need("staff_records", "read")],
  [WRITE, p("/staff(/.*)?"), need("staff_records", "write")],

  // TIME-03 (D-70): time outside visits to approve. Logging one's own is under /me.
  [READ, p("/time"), need("staff_time", "approve")],
  // D-103: the office's week, one person's week or entry, and their mileage. Approving several at once.
  [READ, p("/time/(team|people/:id(/days)?|:id)"), need("staff_time", "approve")],
  [["POST"], p("/time/approve"), need("staff_time", "approve")],
  [READ, p("/travel/(team|people/:id)"), need("staff_time", "approve")],
  // PTO: the company calendar reads who is off (names only); deciding needs approve.
  [READ, p("/time-off/who-is-off"), "signed_in"],
  [READ, p("/time-off(/calendar)?"), need("staff_time", "approve")],
  [["POST"], p("/time-off/:id/(approve|decline)"), need("staff_time", "approve")],
  [["POST"], p("/time/:id/(approve|send-back)"), need("staff_time", "approve")],

  // Payroll (PAY-01, PAY-02).
  [READ, p("/payroll(/.*)?"), need("payroll_export", "read")],
  [WRITE, p("/payroll(/.*)?"), need("payroll_export", "write")],

  // Reports.
  // RPT-04: reports due name clients, so they need the capability as well as the reports.
  [READ, p("/reports/deadlines"), need("report_deadlines", "read")],
  // QA-04: those who review incidents; each sees what row-level security lets them.
  [READ, p("/reports/incidents"), need("incidents", "approve")],
  // SUP-03: the Supervision report needs the capability as well as the reports.
  [READ, p("/reports/supervision"), need("supervision", "read")],
  // SUP-01: logging supervision.
  [WRITE, p("/supervision(/:id)?"), need("supervision", "write")],
  [READ, p("/reports(/.*)?"), need("dashboards", "read")],
  // D-173: Today's numbers. The handler leaves out each part the reader's roles do not open.
  [READ, p("/today/board"), need("dashboards", "read")],

  // Training courses (LMS-01, LMS-02). Assigning follows the client's scope.
  [READ, p("/courses(/.*)?"), need("training", "read")],
  [WRITE, p("/courses(/.*)?"), need("training", "write")],

  // News and library (CONTENT-08). Everyone reads what is addressed to them. Writing needs Owner or
  // Operations, or a BCBA when the agency allows it: a setting, so the route checks it, not this table.
  ["*", p("/content(/.*)?"), need("content", "read")],

  // Settings. The lists every screen needs to name things are open to all staff.
  [READ, p("/settings/(regional-centers|holidays|note-templates|service-log-templates|facilities)(/.*)?"), "signed_in"],
  [READ, p("/settings/audit"), need("audit_log", "read")],
  [["POST"], p("/settings/audit/search"), need("audit_log", "read")],
  // PORTAL-01: the family portal's people sit beside staff on Settings: Users.
  [READ, p("/settings/portal-users"), need("user_management", "write")],
  [READ, p("/settings/data-export(/history)?"), need("data_export", "read")],
  [READ, p("/settings/retention"), need("record_retention", "read")],
  [WRITE, p("/settings/retention(/holds/:id)?"), need("record_retention", "write")],
  // PLAT-13 (D-73): importing from a CSV. Owner and Operations.
  [["POST"], p("/settings/import/:id(/preview|/columns)?"), need("data_import", "write")],
  // STAFF-06: the agency's onboarding and offboarding steps.
  ["*", p("/settings/checklists(/.*)?"), needAll("onboarding", "write")],
  // TEN-02: the agency's web addresses. Changing one changes where people sign in: the Owner alone.
  [READ, p("/settings/domains"), need("web_addresses", "read")],
  [WRITE, p("/settings/domains(/.*)?"), need("web_addresses", "write")],
  [READ, p("/settings(/.*)?"), need("settings", "read")],
  [WRITE, p("/settings(/.*)?"), need("settings", "write")],
];

/** Does any of these roles have this capability at this level? Scope is checked later, where rows are read. */
export const can = roleCan;

/** Does any of these roles have this capability at this level for everyone, with no scope such as "self"? */
export const canAll = (roles: readonly StaffRole[], cap: RoleCapability, level: AccessLevel): boolean =>
  roles.some((r) => {
    const access = ROLE_ACCESS[cap][r];
    return !!access && !access.scope && access.can.includes(level);
  });

/** Null when the roles may make this request; otherwise why not. `path` is without /api/v1. */
export function refusal(method: string, path: string, roles: readonly StaffRole[]): string | null {
  const rule = RULES.find(([methods, re]) => (methods === "*" || methods.includes(method as Method)) && re.test(path));
  if (!rule) return "This request is not open to staff";
  const [, , n] = rule;
  if (n === "signed_in" || (n.unscoped ? canAll : can)(roles, n.cap, n.level)) return null;
  return "Your role can't do this. Ask an Owner or Operations manager if you need it";
}
