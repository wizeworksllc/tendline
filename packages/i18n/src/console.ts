// The operator console's words (D-32, TEN-06 to TEN-11). English only: the
// console is for Tendline's own operators, never for an agency's staff.
import type {
  AgencyTimeZone,
  BreakGlassAccess,
  OperatorRequestKind,
  OperatorRequestState,
  OperatorRole,
  TenantFlag,
  TenantStatus,
} from "@tendline/contracts";

export const consoleWords = {
  product: "Operator console",
  nav: { main: "Console", tenants: "Tenants", walkthroughs: "Walkthroughs", walkthroughsCount: "not answered yet", usage: "Usage", breakGlass: "Break-glass", breakGlassCount: "waiting for a second operator" },
  noClientData: "No client data is shown here.",
  tenantStatus: { onboarding: "Setting up", active: "Live", suspended: "Suspended", closed: "Closed" } satisfies Record<TenantStatus, string>,
  tenantFlag: {
    ai_pack: { label: "AI pack", about: "Note drafting help and visit summaries. A paid add-on." },
    phone_integration: { label: "Phone integration", about: "Crisis line calls logged from the phone system." },
    payroll_direct: { label: "Direct payroll export", about: "Approved hours go straight to the payroll service." },
    nfc_cards: { label: "NFC check-in", about: "Phase 4. Consultants tap a card instead of scanning a code." },
  } satisfies Record<TenantFlag, { label: string; about: string }>,
  operatorRole: { platform_admin: "Platform admin", platform_support: "Support" } satisfies Record<OperatorRole, string>,
  requestKind: { suspend: "Suspend", resume: "Resume", break_glass: "Support access" } satisfies Record<OperatorRequestKind, string>,
  requestState: {
    waiting: "Waiting for a second operator",
    approved: "Approved",
    declined: "Declined",
    running: "Running",
    ended: "Ended",
  } satisfies Record<OperatorRequestState, string>,
  access: { read: "Read only", write: "Read and change" } satisfies Record<BreakGlassAccess, string>,
  /** TEN-11: how a backup restore test went. */
  restoreResult: { passed: "It worked", failed: "It failed" } satisfies Record<"passed" | "failed", string>,
  placement: {
    shared: "Shared Postgres server, row-level security by tenant",
    dedicated: "Its own database",
  } satisfies Record<"shared" | "dedicated", string>,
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
