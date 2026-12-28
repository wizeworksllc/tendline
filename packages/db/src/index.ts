export * from "./schema.ts";
export * as authSchema from "./auth-schema.ts";
export { connect, type Db, type Tx, type Connection } from "./client.ts";
export { clientVisibleTo, withTenant, withOperator, operatorForUser, staffSwitchedOff, resolveTenant, tenantFlags, normalizeHost, type TenantContext, type ResolvedTenant } from "./tenant.ts";
export {
  Placement,
  placementFromEnv,
  usePlacement,
  homeOf,
  forgetHome,
  mirrorUser,
  domainsOf,
  dedicatedRefs,
  appUrlVariable,
  ownerUrlVariable,
  PLACEMENT_TTL_MS,
  type Home,
  type PlacementOptions,
} from "./placement.ts";
export { moveTenant, purgeTenantCopy, type MoveOptions, type MoveReport } from "./move-tenant.ts";
export { agencyDomains, domainHeldElsewhere, addAgencyDomain, recordAgencyDomainCheck, removeAgencyDomain, type AgencyDomainRow } from "./domains.ts";
export { recordAccess, recordOperatorAccess, type AccessEvent } from "./sign-in-audit.ts";
export { getPublicBranding, getPausedAgency, getMailBranding, portalContactLanguage, staffLanguage, type PublicBranding, type MailBranding, type EmailImage } from "./branding.ts";
export { importTenants, suffixDomains } from "./import-tenants.ts";
export { migrate, MIGRATIONS_DIR } from "./migrate.ts";
export { syntheticDataAllowed, SYNTHETIC_CLUSTER_DATABASE } from "./synthetic.ts";
export { ensureAppLogin, scramVerifier, type AppLogin } from "./roles.ts";
export { worksheetFor, enterInvoice } from "./billing.ts";
export { releaseLeaver, endMembership, switchOffLeavers, ownersStaying, stillWorking } from "./leavers.ts";
export { endIdleSessions, sessionInUse } from "./idle.ts";
export { calendarEvent, calendarFingerprint, calendarItems, calendarLink, calendarMakerFor, disconnectCalendar, removeCalendarConnection, syncCalendarConnection, type CalendarEventMaker, type CalendarSyncResult } from "./calendar-sync.ts";
export { monthEndBytes, recordStorage, storedBytes } from "./storage.ts";
export { loadCourse, CourseError, type PutCourseFile } from "./courses.ts";
export { agencyCourses, applyLessons, liveLessonOf, platformCourses, publishAgencyCourse, type CourseFileRow, type CourseStore, type NewCourseFile, type StoredCourse, type StoppedUploadRow } from "./course-store.ts";
export { givenBySelf, syncPlatformCourses } from "./course-sync.ts";
export { beatVideo, claimVideo, clearUnusedCourseFiles, finishVideo, type VideoJob, type VideoResult } from "./course-videos.ts";
export { RETAINED_CLIENTS } from "./retention.ts";
export { settleReportsDue } from "./reports-due.ts";
export { seedConsole } from "./dev-seed/console.ts";
export { DEV_PORTAL_EMAILS } from "./dev-seed/names.ts";
