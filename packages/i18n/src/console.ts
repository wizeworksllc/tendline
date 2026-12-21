// The operator console's words (D-32, TEN-06 to TEN-11). English only: the
// console is for Tendline's own operators, never for an agency's staff.
import type {
  AgencyTimeZone,
  BreakGlassAccess,
  OperatorEventAction,
  OperatorRequestKind,
  OperatorRequestState,
  OperatorRole,
  ReleaseNoteKind,
  TenantFlag,
  TenantStatus,
} from "@tendline/contracts";

const USAGE_NAMES = { tenant: "Tenant", activeStaff: "Active staff", visits: "Visits", notesSigned: "Notes signed", fileBytes: "Files stored", routeLookups: "Route lookups", textsSent: "Texts sent" };

export const consoleWords = {
  product: "Operator console",
  /** C10: an older log row that did not keep its facts. The log is append-only, so it stays as it was written. */
  detailNotRecorded: "Not recorded",
  nav: { main: "Console", tenants: "Tenants", walkthroughs: "Walkthroughs", walkthroughsCount: "not answered yet", usage: "Usage", breakGlass: "Break-glass", breakGlassCount: "waiting for a second operator", releases: "Releases", auditLog: "Audit log" },
  /** TEN-10: the Tenants page's count of what is open on Break-glass, read from the same list as the sidebar's badge. */
  openRequests: {
    none: "No support access",
    waiting: (n: number) => `${n} waiting for approval`,
    running: (n: number) => `${n} running`,
    both: (waiting: number, running: number) => `${waiting} waiting, ${running} running`,
  },
  /** TEN-10: the Break-glass page's ask form and a waiting request's own controls. */
  breakGlass: {
    agency: "Agency",
    chooseAgency: "Choose an agency",
    agencyMissing: "Choose the agency you need access to.",
    reasonShort: (min: number) => `Say why in at least ${min} characters.`,
    /** Under the asker's own waiting request: who answers it, and when it ends unanswered. */
    waitsFor: (expires: string) => `A second operator approves or declines it. If nobody does, it expires at ${expires}.`,
    withdraw: "Withdraw…",
    withdrawTitle: (agency: string) => `Withdraw your request for ${agency}?`,
    withdrawLines: [
      { tone: "main", result: "The request stops waiting", detail: "Nobody can approve it after this. Ask again if you still need it." },
      { tone: "none", result: "The record stays", detail: "It shows as withdrawn in the history, and the audit log records it." },
    ] as const,
    withdrawConfirm: "Withdraw",
    withdrawPending: "Withdrawing…",
    withdrawKeep: "Keep waiting",
    /** How a request that never started ended, in "Last 30 days". */
    neverStarted: "Never started",
    asked: (at: string) => `Asked ${at}`,
    by: (name: string) => `by ${name}`,
    noAnswer: (hours: number) => `No answer in ${hours} h`,
    notApproved: "Not approved",
  },
  /** REL-17: what changed in each release, and the notes sent before it (REL-06). */
  releases: {
    title: "Releases",
    lede: "Every version of Tendline, what changed in it and where it runs.",
    column: { release: "Release", runs: "Where it runs", changes: "Changes", released: "Released", sent: "Notes sent" },
    next: "Next release",
    nextHint: "Not numbered yet",
    notYet: "Not yet",
    notSent: "Not sent",
    replaced: "Replaced",
    environment: { dev: "Dev", staging: "Staging", prod: "Production", local: "This computer" },
    changesIn: (version: string) => `Changes in ${version}`,
    changesNext: "Changes in the next release",
    changesNextText: "They get a number when the release is cut. Then you can send the notes.",
    notesWent: (agency: string, day: string) => `Notes went to ${agency} on ${day}.`,
    notesNotSent: "The notes are not sent yet.",
    change: { change: "Change", kind: "Kind", who: "Who sees it", website: "Website", requirement: "Requirement", code: "Code change" },
    kind: { new: "New", changed: "Changed", fixed: "Fixed", internal: "Internal" } satisfies Record<ReleaseNoteKind, string>,
    onlyUs: "Only us",
    allStaff: "All staff",
    consultants: "Consultants",
    families: "Families",
    noPull: "At the cut",
    open: "Open",
    changesCount: (n: number) => (n === 1 ? "1 change" : `${n} changes`),
    yes: "Yes",
    no: "No",
    source: "The words come from the code. To fix a word, change the note there. Nobody edits them here.",
    send: "Send notes",
    sendAgain: "Send again",
    sendTitle: (version: string) => `Send the notes for ${version}`,
    sendLede: "The agency’s project lead gets the changes for the agency’s apps, in the agency’s language. Changes only we see are left out.",
    agency: "Agency",
    chooseAgency: "Choose an agency",
    email: "Email of the project lead",
    sending: "Sending…",
    sent: "Notes sent",
    noneTitle: "No releases yet",
    noneText: "A release shows here once it has a number.",
  },
  missing: { title: "We couldn't find that page", text: "The link may be old, or the agency's short name changed.", home: "Go to Tenants" },
  tenantStatus: { onboarding: "Setting up", active: "Live", suspended: "Suspended", closed: "Closed" } satisfies Record<TenantStatus, string>,
  tenantFlag: {
    ai_pack: { label: "AI pack", about: "Consultants dictate session notes, reviewers check a note for gaps, and a referral PDF fills the referral form. A paid add-on." },
    phone_integration: { label: "Phone integration", about: "Crisis line calls logged from the phone system." },
    payroll_direct: { label: "Direct payroll export", about: "Approved hours go straight to the payroll service." },
    nfc_cards: { label: "NFC check-in", about: "Consultants tap a card instead of scanning a code." },
    facility_portal: { label: "Facility portal", about: "Group homes and day programs sign in to the portal. Off: facility contacts can't sign in or be invited." },
    calendar_sync: { label: "Calendar sync", about: "Staff put their own visits, sessions and time off in their own Google or Microsoft 365 calendar. Times and a link only, never a client." },
  } satisfies Record<TenantFlag, { label: string; about: string }>,
  /** TEN-08: under an add-on this server has no provider for (no AI model, phone system or payroll service). */
  noProvider: "Not set up on this server. Turning it on does nothing yet.",
  /** TEN-08: a switch for something not built yet (TENANT_FLAGS_NOT_BUILT). */
  notBuilt: "Not built",
  notBuiltWhy: "Not built yet, so it stays off.",
  /** TEN-08: what turning a switch off takes away, for the question asked first. Turning one on is instant. */
  flagOff: {
    ai_pack: [
      { result: "Dictation, note checks and referral reading stop", detail: "The buttons go from the staff and consultant apps at once." },
      { result: "Drafts already saved stay", detail: "Notes written with it keep their text and their AI-drafted label." },
    ],
    phone_integration: [
      { result: "Calls are no longer logged from the phone system", detail: "Crisis calls are logged by hand again." },
      { result: "Calls already logged stay", detail: "Nothing in the crisis call log is removed." },
    ],
    payroll_direct: [
      { result: "Approved hours stop going to the payroll service", detail: "Billing staff download the payroll file instead." },
      { result: "Periods already sent stay sent", detail: "Nothing is taken back from the payroll service." },
    ],
    nfc_cards: [
      { result: "Consultants can't tap a card", detail: "They scan the visit code instead." },
      { result: "Visit codes stay as they are", detail: "Every code in a binder keeps working." },
    ],
    facility_portal: [
      { result: "Every facility contact is signed out", detail: "Group home and day program staff lose the portal at their next click, and can't be invited." },
      { result: "Families keep the portal", detail: "Only facility contacts are affected. Their records and invites are kept for when it is on again." },
    ],
    calendar_sync: [
      { result: "Nothing more goes to staff calendars", detail: "Settings: Calendar sync and each person's calendar page go from the staff and consultant apps." },
      { result: "Events already sent stay", detail: "Connections are kept, so turning it on again picks up where it stopped." },
    ],
  } satisfies Record<TenantFlag, { result: string; detail: string }[]>,
  flagOffTitle: (flag: string, agency: string) => `Turn off ${flag} for ${agency}?`,
  flagOffConfirm: "Turn off",
  flagOffPending: "Turning off…",
  flagOffKeep: "Keep it on",
  /** TEN-03: the agency's primary colour under the AA contrast the buttons need. */
  lowContrast: "Low contrast",
  lowContrastWhy: "White text on buttons and the header band is hard to read. The agency changes it on Settings: Branding.",
  operatorRole: { platform_admin: "Platform admin", platform_support: "Support" } satisfies Record<OperatorRole, string>,
  requestKind: { suspend: "Suspend", resume: "Resume", break_glass: "Support access" } satisfies Record<OperatorRequestKind, string>,
  requestState: {
    waiting: "Needs approval",
    approved: "Approved",
    declined: "Declined",
    withdrawn: "Withdrawn",
    expired: "Expired",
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
    domain_verified: "Connected an address",
    domain_checked: "Checked an address's DNS",
    domain_steps_sent: "Sent an address's DNS steps",
    domain_made_main: "Made an address the main one",
    domain_removed: "Removed an address",
    owner_invited: "Invited an Owner",
    request_made: "Asked a second operator",
    request_approved: "Approved a request",
    request_declined: "Declined a request",
    request_withdrawn: "Withdrew a request",
    request_expired: "Request expired unanswered",
    access_ended: "Ended support access",
    restore_test_logged: "Logged a restore test",
    walkthrough_answered: "Marked a walkthrough request answered",
    usage_downloaded: "Downloaded usage",
    release_notes_sent: "Sent release notes",
  } satisfies Record<OperatorEventAction, string>,
  /** TEN-06 (C10): the audit log's filters above the list. Each select's first choice clears it. */
  auditFilters: {
    tenant: "Tenant",
    allTenants: "All tenants",
    action: "What",
    allActions: "All changes",
    operator: "Operator",
    allOperators: "All operators",
    /** The empty list when a filter is on. */
    none: "No changes match these filters",
    clear: "Clear filters",
  },
  /** TEN-06 (C10): a row's detail when the event names more addresses than fit. */
  moreHosts: (n: number) => `and ${n} more`,
  /** TEN-11: how a backup restore test went. */
  restoreResult: { passed: "It worked", failed: "It failed" } satisfies Record<"passed" | "failed", string>,
  /** TEN-11: the Usage page's columns, what each counts, and its download. */
  usage: {
    /** The columns, as "What each column counts" names them. */
    names: USAGE_NAMES,
    /** The table's and the CSV's headings. filesToday: the month under way, when Files stored is today's size, not the month's end. */
    columns: (filesToday: boolean) => ({ ...USAGE_NAMES, fileBytes: filesToday ? "Files stored today" : "Files at month end" }),
    total: "All tenants",
    notRecorded: "Not recorded",
    download: "Download CSV",
    downloadRefused: "Only a platform admin can download usage. Ask one for the file.",
    downloadFailed: "The usage file could not be made. Reload the Usage page and download it again.",
    csvBytes: (column: string) => `${column} (bytes)`,
    about: "What each column counts",
    explain: {
      activeStaff: "People who signed in to the agency's apps at least once in the month.",
      visits: "Visits dated in the month, done or still booked. Cancelled visits are left out.",
      notesSigned: "Visit notes signed in the month.",
      fileBytes: "Photos, documents and signed PDFs the agency keeps: today's size for this month, the size at the month's end for a past month. A dash means no size was recorded that month. Storage cost grows with it.",
      routeLookups: "Road-distance lookups for mileage, one per trip. Routing runs on our own server, so there is no fee for each lookup; many lookups only add load to that server.",
      textsSent: "Text messages sent for the agency, such as portal sign-in codes. Each text costs money, so this cost grows with use.",
    },
  },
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
