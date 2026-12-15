// The operator console's words (D-32, TEN-06 to TEN-11). English only: the
// console is for Tendline's own operators, never for an agency's staff.
import type {
  AgencyTimeZone,
  BreakGlassAccess,
  OperatorEventAction,
  OperatorRequestKind,
  OperatorRequestState,
  OperatorRole,
  TenantFlag,
  TenantStatus,
} from "@tendline/contracts";

export const consoleWords = {
  product: "Operator console",
  nav: { main: "Console", tenants: "Tenants", walkthroughs: "Walkthroughs", walkthroughsCount: "not answered yet", usage: "Usage", breakGlass: "Break-glass", breakGlassCount: "waiting for a second operator", auditLog: "Audit log" },
  noClientData: "No client data is shown here.",
  /** TEN-10: the Tenants page's count of what is open on Break-glass, read from the same list as the sidebar's badge. */
  openRequests: {
    none: "No support access",
    waiting: (n: number) => `${n} waiting for a second operator`,
    running: (n: number) => `${n} running`,
    both: (waiting: number, running: number) => `${waiting} waiting, ${running} running`,
  },
  missing: { title: "We couldn't find that page", text: "The link may be old, or the agency's short name changed.", home: "Go to Tenants" },
  tenantStatus: { onboarding: "Setting up", active: "Live", suspended: "Suspended", closed: "Closed" } satisfies Record<TenantStatus, string>,
  tenantFlag: {
    ai_pack: { label: "AI pack", about: "Consultants dictate session notes, reviewers check a note for gaps, and a referral PDF fills the referral form. A paid add-on." },
    phone_integration: { label: "Phone integration", about: "Crisis line calls logged from the phone system." },
    payroll_direct: { label: "Direct payroll export", about: "Approved hours go straight to the payroll service." },
    nfc_cards: { label: "NFC check-in", about: "Phase 4. Consultants tap a card instead of scanning a code." },
    facility_portal: { label: "Facility portal", about: "Group homes and day programs sign in to the portal. Off: facility contacts can't sign in or be invited." },
  } satisfies Record<TenantFlag, { label: string; about: string }>,
  /** TEN-08: under an add-on this server has no provider for. */
  noProvider: {
    ai_pack: "No AI model is set up on this server. On, the agency sees nothing new until one is.",
    phone_integration: "No phone system is set up on this server. On, no calls come in until one is.",
    payroll_direct: "No payroll service is set up on this server. On, the agency sees nothing new until one is.",
  } satisfies Partial<Record<TenantFlag, string>>,
  operatorRole: { platform_admin: "Platform admin", platform_support: "Support" } satisfies Record<OperatorRole, string>,
  requestKind: { suspend: "Suspend", resume: "Resume", break_glass: "Support access" } satisfies Record<OperatorRequestKind, string>,
  requestState: {
    waiting: "Needs approval",
    approved: "Approved",
    declined: "Declined",
    running: "Running",
    ended: "Ended",
  } satisfies Record<OperatorRequestState, string>,
  access: { read: "Read only", write: "Read and change" } satisfies Record<BreakGlassAccess, string>,
  /** TEN-06: what an operator did, as the console's audit log says it. */
  operatorEvent: {
    tenant_created: "Added the agency",
    tenant_renamed: "Changed the name",
    plan_changed: "Changed the plan",
    flag_changed: "Switched an add-on",
    went_live: "Took the agency live",
    domain_added: "Added an address",
    domain_verified: "Checked an address's DNS",
    domain_made_main: "Made an address the main one",
    domain_removed: "Removed an address",
    owner_invited: "Invited an Owner",
    request_made: "Asked a second operator",
    request_approved: "Approved a request",
    request_declined: "Declined a request",
    access_ended: "Ended support access",
    restore_test_logged: "Logged a restore test",
    walkthrough_answered: "Marked a walkthrough request answered",
  } satisfies Record<OperatorEventAction, string>,
  /** TEN-11: how a backup restore test went. */
  restoreResult: { passed: "It worked", failed: "It failed" } satisfies Record<"passed" | "failed", string>,
  placement: {
    shared: "Shared Postgres server, row-level security by tenant",
    dedicated: "Its own database",
  } satisfies Record<"shared" | "dedicated", string>,
  /** The Tenants list's Database column. */
  placementShort: { shared: "Shared database", dedicated: "Own database" } satisfies Record<"shared" | "dedicated", string>,
  moving: {
    now: (since: string) => `Moving since ${since}. Changes in this agency are paused until the copy is checked, usually a few minutes. Reading still works.`,
    how: "An engineer moves an agency with the move tool, at a quiet time. Changes pause for a few minutes while the data is copied and checked. The console never holds the database passwords a move needs.",
  },
  timeZone: {
    "America/Los_Angeles": "Pacific (Los Angeles)",
    "America/Denver": "Mountain (Denver)",
    "America/Phoenix": "Arizona (Phoenix)",
    "America/Chicago": "Central (Chicago)",
    "America/New_York": "Eastern (New York)",
    "America/Anchorage": "Alaska (Anchorage)",
    "Pacific/Honolulu": "Hawaii (Honolulu)",
  } satisfies Record<AgencyTimeZone, string>,
};

export type ConsoleWords = typeof consoleWords;
