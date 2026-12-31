// The Tendline API (/api/v1). Every request is matched to one tenant by its
// host before anything else (TEN-02); unknown hosts get a plain 404.
import { nameRequest, recordError } from "@tendline/telemetry";
import { matchedRoutes } from "hono/route";
import { Hono, type Context } from "hono";
import { themePrimary } from "@tendline/documents";
import { getMailBranding, getPausedAgency, getPublicBranding, resolveTenant, domainsOf, sessionInUse, withTenant, type Db, type Tx } from "@tendline/db";
import { mailBrand } from "@tendline/mail";
import { cardPrefix, cardRoutes, type CardPlaceOf } from "./cards.ts";
import { clientRoutes } from "./clients.ts";
import { clientPeopleRoutes } from "./client-people.ts";
import { diagnosisRoutes } from "./diagnoses.ts";
import { placeRoutes } from "./places.ts";
import { documentRoutes } from "./documents.ts";
import { photoRoutes } from "./photos.ts";
import { staffDocumentRoutes } from "./staff-documents.ts";
import { checklistRoutes } from "./checklists.ts";
import { directoryRoutes } from "./directory.ts";
import { calendarRoutes } from "./calendar.ts";
import { importRoutes } from "./imports.ts";
import { behaviorRoutes } from "./behavior.ts";
import { refusal } from "./access.ts";
import { fail, pgCode, UUID, type Env } from "./http.ts";
import type { ApiError } from "@tendline/contracts";
import { AlreadyBooked, CrisisLineSame, Invalid, NeedsOk } from "./parse.ts";
import { searchRoutes } from "./search.ts";
import { settingsRoutes } from "./settings.ts";
import { retentionRoutes } from "./retention.ts";
import { payrollFileRoutes } from "./payroll-file.ts";
import { holidayRoutes } from "./holidays.ts";
import { auditLogRoutes } from "./audit-log.ts";
import { generalRoutes } from "./general.ts";
import { domainRoutes, systemDns, type DnsLookup } from "./domains.ts";
import { documentArt, siteImageRoutes } from "./site-images.ts";
import { websiteBlockRoutes } from "./website-blocks.ts";
import { jobOpeningRoutes } from "./job-openings.ts";
import { websiteServiceRoutes } from "./website-services.ts";
import { websiteTestimonialRoutes } from "./website-testimonials.ts";
import { websiteMessageRoutes } from "./website-messages.ts";
import { reportScheduleRoutes } from "./report-schedules.ts";
import { portalUserRoutes } from "./portal-users.ts";
import { renewalRoutes } from "./renewal-requests.ts";
import { mileageRoutes } from "./mileage.ts";
import { verificationRoutes } from "./verification.ts";
import { noteTemplateRoutes } from "./note-templates.ts";
import { serviceLogTemplateRoutes } from "./service-log-templates.ts";
import { planTemplateRoutes } from "./plan-templates.ts";
import { staffRoutes } from "./staff.ts";
import { approvalRoutes } from "./approvals.ts";
import { planRoutes } from "./plans.ts";
import { crisisRoutes } from "./crisis.ts";
import { taskRoutes } from "./tasks.ts";
import { questionRoutes } from "./questions.ts";
import { incidentRoutes } from "./incidents.ts";
import { specialReportRoutes } from "./special-reports.ts";
import { messageRoutes } from "./messages.ts";
import { referralRoutes } from "./referrals.ts";
import { billingRoutes } from "./billing.ts";
import { reportRoutes } from "./reports.ts";
import { reportTrendRoutes } from "./report-trends.ts";
import { todayBoardRoutes } from "./today-board.ts";
import { myBoardRoutes } from "./my-board.ts";
import { reportDeadlineRoutes } from "./report-deadlines.ts";
import { goalRoutes } from "./goals.ts";
import { serviceLogRoutes } from "./service-log.ts";
import { supervisionRoutes } from "./supervision.ts";
import { visitRoutes } from "./visits.ts";
import { seriesRoutes } from "./visit-series.ts";
import { groupRoutes } from "./visit-groups.ts";
import { timeEntryRoutes } from "./time-entries.ts";
import { teamTimeRoutes } from "./team-time.ts";
import { timeOffRoutes } from "./time-off.ts";
import { availabilityRoutes } from "./availability.ts";
import { individualNoteRoutes } from "./individual-notes.ts";
import { visitSubmitRoutes } from "./visit-submit.ts";
import { aiRoutes } from "./ai.ts";
import type { ModelAdapter } from "@tendline/adapter-model";
import type { PayrollPusher } from "@tendline/adapter-payroll";
import type { TelephonyAdapter } from "@tendline/adapter-telephony";
import type { CalendarAdapter } from "@tendline/adapter-calendar";
import { calendarSyncRoutes } from "./calendar-sync.ts";
import { phoneCallRoutes, telephonyWebhooks } from "./telephony.ts";
import { meRoutes } from "./me.ts";
import { myClientRoutes } from "./my-clients.ts";
import { myWorkRoutes } from "./my-work.ts";
import { usageRoutes } from "./usage.ts";
import { teamNoteRoutes } from "./team-notes.ts";
import { payrollRoutes } from "./payroll.ts";
import { privatePayRoutes } from "./private-pay.ts";
import { checkInRoutes } from "./check-in.ts";
import { replayedAt, replaySecret, syncRoutes } from "./sync.ts";
import { supportInUse, supportRoutes, supportToken } from "./support.ts";
import { straightLineEstimate, type RoutingAdapter } from "@tendline/adapter-routing";
import { noGeocoder, type GeocodingAdapter } from "@tendline/adapter-geocoding";
import { facilityRoutes } from "./facilities.ts";
import { authorizationRoutes } from "./authorizations.ts";
import { centerRoutes } from "./centers.ts";
import { partnerRoutes } from "./partners.ts";
import { facilitySessionRoutes } from "./facility-sessions.ts";
import { expenseRoutes } from "./expenses.ts";
import { dataExportRoutes } from "./data-export.ts";
import { notificationRoutes } from "./notifications.ts";
import { whatsNewRoutes } from "./whats-new.ts";
import { loadReleases, type Releases } from "@tendline/releases";
import { NOTES_DIR } from "@tendline/releases/dir";
import { memoryStorage, type StorageAdapter } from "@tendline/adapter-storage";
import { memoryEmail, type EmailAdapter } from "@tendline/adapter-email";
import type { SmsAdapter } from "@tendline/adapter-sms";
import { textSignInRoutes } from "./text-sign-in.ts";
import { getConnInfo } from "@hono/node-server/conninfo";
import { platformRoutes } from "./platform.ts";
import { publicRoutes } from "./public.ts";
import { walkthroughRoutes } from "./walkthroughs.ts";
import { portalRoutes } from "./portal.ts";
import { trainingRoutes } from "./training.ts";
import { contentRoutes, Forbidden } from "./content.ts";
import type { Auth } from "@tendline/auth";
import { staff } from "@tendline/db";
import { IDLE_MINUTES, STAFF_ROLES, type Branding, type StaffRole } from "@tendline/contracts";
import { eq } from "drizzle-orm";

export interface AppOptions {
  db: Db;
  /** Read the tenant host from X-Forwarded-Host. Only behind a proxy we run (Caddy, or the local staff app). */
  trustForwardedHost: boolean;
  /**
   * LOCAL DEVELOPMENT ONLY: act as a signed-in Owner without signing in.
   * Sign-in (Better Auth) replaces this next. The server refuses to start with
   * it in production.
   */
  devNoAuth: boolean;
  /** Road miles for mileage (EXP-01). Tests and local runs without one get the straight-line estimate. */
  routing?: RoutingAdapter;
  /** Addresses to map points for the location check (VISIT-03, VISIT-10). Tests and local runs without one find nothing. */
  geocoding?: GeocodingAdapter;
  /** Files on client records (CLIENT-07). Tests and runs without one keep files in memory. */
  storage?: StorageAdapter;
  /** Confirmations and notices (PLAT-10). Tests and runs without one keep mail in memory. */
  email?: EmailAdapter;
  /** PORTAL-01: texts sign-in codes. Without one the portal offers email codes only. */
  sms?: SmsAdapter | null;
  /** The AI pack's model (REF-08, VISIT-13, CLIENT-08). Without one, the AI pack stays off. */
  model?: ModelAdapter | null;
  /** PAY-03: the payroll provider for the payroll_direct add-on. Without one, the CSV download only. */
  payroll?: PayrollPusher | null;
  /** CRISIS-06: the phone provider for the phone_integration add-on. Without one, calls are logged by hand. */
  telephony?: TelephonyAdapter | null;
  /** CAL-05: the calendar provider for the calendar_sync switch. Without one, staff can't connect a calendar. */
  calendar?: CalendarAdapter | null;
  /** CAL-02: signs the calendar connect state; the sign-in secret in production. Without it, a random one for this process. */
  calendarStateSecret?: string | undefined;
  /** PLAT-01: sign-in. Without it (and without devNoAuth) every tenant route answers 401. */
  auth?: Auth;
  /** PLAT-01: staff turn on a second factor before they see anything. Tests that are not about it turn this off. */
  requireMfa?: boolean;
  /** PLAT-01 automatic logoff: minutes without use before a web session ends (idleMinutesFrom). Default IDLE_MINUTES. */
  idleMinutes?: number;
  /** PORTAL-01: how a link to the agency's portal is written, with {host} for its address. Default https://{host}. */
  portalOrigin?: string | undefined;
  /** D-32: the operator console's address. Without it the platform routes answer 404 everywhere. */
  consoleHost?: string | null;
  /**
   * PLAT-01: runs a sign-in text after the answer is sent, so the answer takes as long for a
   * known number as for an unknown one. Without it the request waits for the text (tests).
   */
  background?: (task: Promise<unknown>) => void;
  /** TEN-02: the address agency domains point their CNAME at, for the DNS check on Settings: Domains and in the console. */
  edgeHost?: string | undefined;
  /** TEN-02: how a DNS check looks records up. Tests give their own answers; default the system resolver. */
  dns?: DnsLookup;
  /** How a link to an agency's staff app is written, with {host}. Default https://{host}. */
  staffOrigin?: string | undefined;
  /** How a link to an agency's consultant app is written, with {host}. Default https://{host}. */
  fieldOrigin?: string | undefined;
  /** CLIENT-04: how a visit code's address is written, with {host} for the agency's card or website address. Default https://{host}. */
  siteOrigin?: string | undefined;
  /** MKT-07: where a walkthrough request is announced by email. Without it requests are saved and only the console shows them. */
  walkthroughEmail?: string | null;
  /** REL-17: the release notes. Tests give their own; default the ones in packages/releases. */
  releases?: Releases;
  /** The environment this runs in (TENDLINE_ENV), for the console's Releases. */
  environment?: string | undefined;
}

/** The route template that answers this request, such as /api/v1/clients/:id. Middleware (method ALL) is skipped. */
function routeOf(c: Context): string {
  const routes = matchedRoutes(c);
  return (routes.find((r) => r.method !== "ALL") ?? routes.at(-1))?.path ?? "unmatched";
}

export function createApp(opts: AppOptions) {
  const { db } = opts;
  const storage = opts.storage ?? memoryStorage();
  /** WEB-08: the agency's logo, icon and wordmark for a PDF, read in the request's own transaction. */
  // TEN-03, WEB-08: the agency's images and colour for its PDFs.
  const art = async (c: Context, tx: Tx) => documentArt(tx, storage, themePrimary((await getPublicBranding(db, hostOf(c)))?.theme));
  const geocoding = opts.geocoding ?? noGeocoder();
  /** PLAT-01 automatic logoff: the idle limit for every web session this API checks. */
  const idleMinutes = opts.idleMinutes ?? IDLE_MINUTES;
  const app = new Hono<Env>().basePath("/api/v1");
  const secret = replaySecret();
  const releases = opts.releases ?? loadReleases(NOTES_DIR);

  const hostOf = (c: Context) =>
    (opts.trustForwardedHost ? c.req.header("x-forwarded-host") : undefined) ?? c.req.header("host") ?? "";

  // PLAT-11: each request's span is named after its route template, never the path called.
  app.use("*", async (c, next) => {
    await next();
    nameRequest(c.req.method, routeOf(c));
  });

  app.get("/health", (c) => c.json({ ok: true }));

  // Public: what a front end needs to paint itself. No client data.
  app.get("/branding", async (c) => {
    const branding = await getPublicBranding(db, hostOf(c));
    if (!branding) {
      // TEN-06: a suspended agency's address says so, with its name only.
      const paused = await getPausedAgency(db, hostOf(c));
      if (paused) return c.json({ error: { code: "AGENCY_PAUSED", message: "This agency is paused" }, paused }, 423);
      return fail(c, 404, "UNKNOWN_HOST", "Not found");
    }
    c.header("Cache-Control", "public, max-age=60");
    const { fieldHost, ...rest } = branding;
    // PLAT-01 (D-60): the staff sign-in page's "On your phone?" link.
    const fieldApp = fieldHost ? (opts.fieldOrigin ?? "https://{host}").replace("{host}", fieldHost) : null;
    return c.json({ ...rest, fieldApp } satisfies Branding);
  });

  /** Who sent a request: the proxy's word when we run the proxy, else the socket. */
  const clientAddress = (c: Context) => {
    if (opts.trustForwardedHost) {
      const first = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
      if (first) return first;
    }
    try {
      return getConnInfo(c).remote.address ?? "unknown";
    } catch {
      return "unknown"; // in tests there is no socket
    }
  };

  // Public: the agency's website, with no sign-in (REF-01, WEB-06). No client data comes back.
  app.route("/public", publicRoutes(db, { storage, email: opts.email ?? memoryEmail(), clientAddress, hostOf, staffOrigin: opts.staffOrigin }));

  // CRISIS-06: the phone provider's webhooks on the agency's address. No sign-in: the adapter checks each request.
  app.route("/telephony", telephonyWebhooks(db, { telephony: opts.telephony ?? null, hostOf }));

  // MKT-07: a walkthrough asked for on Tendline's own website. No sign-in, no agency.
  app.route("/walkthrough-requests", walkthroughRoutes(db, { email: opts.email ?? memoryEmail(), notify: opts.walkthroughEmail ?? null, consoleHost: opts.consoleHost ?? null, clientAddress }));

  // PLAT-01: Better Auth's own routes: sign in, codes, second factor, sign out.
  const auth = opts.auth;
  // PORTAL-01: a code by text, ahead of Better Auth's own routes.
  if (auth) app.route("/auth/text", textSignInRoutes(db, { auth, sms: opts.sms ?? null, hostOf, background: opts.background }));
  if (auth) app.on(["GET", "POST"], "/auth/*", (c) => auth.handler(c.req.raw));

  // D-32: the operator console. Its own address and sign-in check, before the staff one below.
  app.route("/platform", platformRoutes(db, {
    auth,
    consoleHost: opts.consoleHost ?? null,
    hostOf,
    devNoAuth: opts.devNoAuth,
    requireMfa: opts.requireMfa ?? true,
    idleMinutes,
    email: opts.email ?? memoryEmail(),
    storage,
    staffOrigin: opts.staffOrigin,
    edgeHost: opts.edgeHost,
    dns: opts.dns ?? systemDns,
    providers: { ai_pack: Boolean(opts.model), phone_integration: Boolean(opts.telephony), payroll_direct: Boolean(opts.payroll), calendar_sync: Boolean(opts.calendar) },
    releases,
    environment: opts.environment,
  }));

  // PORTAL-01: the family and facility portal. Its own sign-in check, before the staff one below.
  app.route("/portal", portalRoutes(db, { auth, storage, hostOf, idleMinutes, art }));

  const email = opts.email ?? memoryEmail();
  /** The agency's portal address (null when it has none), its name, and how its email looks (PLAT-10). */
  const portal = async (c: Context<Env>) => {
    // Listed main address first (current_tenant_domains), so the first portal one is the one to use.
    const row = (await domainsOf(db, c.var.tenantId)).find((d) => d.kind === "portal");
    // The request reached this agency through this host, so the agency answers there.
    const branding = await getMailBranding(db, hostOf(c));
    if (!branding) throw new Error("No agency answers at this request's address");
    return { link: row ? (opts.portalOrigin ?? "https://{host}").replace("{host}", row.host) : null, agency: branding.displayName, brand: mailBrand(branding) };
  };

  /**
   * The staff member behind this request: a session made on this agency's
   * address (TEN-02), a staff row linked to that person, still active. "mfa"
   * when they have not turned on a second factor yet. "idle" when a session on
   * the office app went the idle limit without use: it is ended (PLAT-01 automatic
   * logoff). The consultant app locks on the phone instead, so it is not timed here.
   */
  type Who = { id: string; roles: readonly StaffRole[] };
  const signedInStaff = async (c: Context, tenantId: string, timed: boolean): Promise<Who | "mfa" | "idle" | null> => {
    if (!auth) return null;
    const found = await auth.api.getSession({ headers: c.req.raw.headers }).catch(() => null);
    if (!found || found.session.activeOrganizationId !== tenantId) return null;
    if (timed && !(await sessionInUse(db, found.session.id, idleMinutes, "staff"))) return "idle";
    const [row] = await withTenant(db, { tenantId }, (tx) =>
      tx.select({ id: staff.id, active: staff.active, roles: staff.roles }).from(staff).where(eq(staff.userId, found.user.id)),
    );
    if (!row?.active) return null;
    if ((opts.requireMfa ?? true) && !found.user.twoFactorEnabled) return "mfa";
    return { id: row.id, roles: row.roles };
  };

  /** DEV and tests only: the staff member a test names, with their roles. */
  const namedStaff = async (tenantId: string, id: string): Promise<Who | null> => {
    const [row] = await withTenant(db, { tenantId }, (tx) => tx.select({ id: staff.id, roles: staff.roles }).from(staff).where(eq(staff.id, id)));
    return row ?? null;
  };

  // TEN-10: support access trades the console's one-time ticket for a session here, before the sign-in check.
  app.route("/support", supportRoutes(db, { hostOf, idleMinutes }));

  // Everything below is tenant data: tenant from host, then a signed-in user.
  app.use("/*", async (c, next) => {
    const tenant = await resolveTenant(db, hostOf(c));
    if (!tenant || !["onboarding", "active"].includes(tenant.tenantStatus)) {
      return fail(c, 404, "UNKNOWN_HOST", "Not found");
    }
    // PORTAL-01: the portal address serves only /portal. Staff data never answers there, even in local development.
    if (tenant.domainKind === "portal") return fail(c, 404, "NOT_FOUND", "Not found");
    c.set("tenantId", tenant.tenantId);
    c.set("host", hostOf(c));
    c.set("support", null);
    // TEN-10: a Tendline operator under a running support grant, on the staff app's address only.
    // PLAT-01: it ends after the idle limit without use, like a staff sign-in.
    const supportCookie = tenant.domainKind === "app" ? supportToken(c) : null;
    const support = supportCookie ? await supportInUse(db, supportCookie, tenant.tenantId, idleMinutes) : null;
    if (support === "idle") return fail(c, 401, "SIGNED_OUT_IDLE", `Support access ended after ${idleMinutes} minutes without use. Open the agency again from the console`);
    if (support) {
      c.set("support", support);
      c.set("userId", null);
      c.set("roles", STAFF_ROLES);
      // Saying "still here" changes nothing, so read-only support may say it.
      const stillHere = c.req.method === "POST" && c.req.path.replace(/^\/api\/v1/, "") === "/me/still-here";
      if (support.access === "read" && c.req.method !== "GET" && c.req.method !== "HEAD" && !stillHere) {
        return fail(c, 403, "SUPPORT_READ_ONLY", "Your support access to this agency is read only. Ask for read and change access in the console");
      }
    } else if (opts.devNoAuth) {
      // DEV and tests only: a real session when there is one, else the staff
      // member a test names in a header, else nobody (the staff app's Owner).
      const session = await signedInStaff(c, tenant.tenantId, tenant.domainKind === "app");
      const devStaff = c.req.header("x-tendline-dev-staff");
      const who = session && session !== "mfa" && session !== "idle" ? session : devStaff && UUID.test(devStaff) ? await namedStaff(tenant.tenantId, devStaff) : null;
      c.set("userId", who?.id ?? null);
      c.set("roles", who?.roles ?? STAFF_ROLES);
    } else {
      const who = await signedInStaff(c, tenant.tenantId, tenant.domainKind === "app");
      if (!who) return fail(c, 401, "AUTH_REQUIRED", "Sign in required");
      if (who === "idle") return fail(c, 401, "SIGNED_OUT_IDLE", `Signed out after ${idleMinutes} minutes without use. Sign in again`);
      if (who === "mfa") return fail(c, 403, "MFA_REQUIRED", "Turn on two-step sign-in to continue");
      c.set("userId", who.id);
      c.set("roles", who.roles);
    }
    const denied = refusal(c.req.method, c.req.path.replace(/^\/api\/v1/, ""), c.var.roles);
    if (denied) return fail(c, 403, "FORBIDDEN", denied);
    c.set("replayAt", replayedAt(c, secret));
    await next();
  });

  app.route("/settings", settingsRoutes(db));
  app.route("/settings", holidayRoutes(db));
  app.route("/settings", auditLogRoutes(db));
  app.route("/settings", generalRoutes(db));
  app.route("/settings", domainRoutes(db, { consoleHost: opts.consoleHost ?? null, edgeHost: opts.edgeHost, dns: opts.dns ?? systemDns, email, hostOf }));
  app.route("/settings", siteImageRoutes(db, storage));
  app.route("/settings", websiteBlockRoutes(db));
  app.route("/settings", jobOpeningRoutes(db));
  app.route("/settings", websiteServiceRoutes(db));
  app.route("/settings", websiteTestimonialRoutes(db));
  app.route("/me", reportScheduleRoutes(db));
  app.route("/settings", portalUserRoutes(db));
  app.route("/settings", mileageRoutes(db));
  app.route("/settings", verificationRoutes(db));
  app.route("/settings", noteTemplateRoutes(db));
  app.route("/settings", serviceLogTemplateRoutes(db));
  app.route("/settings", planTemplateRoutes(db));
  app.route("/settings", facilityRoutes(db, geocoding));
  app.route("/settings", dataExportRoutes(db, storage));
  app.route("/settings", retentionRoutes(db));
  app.route("/settings", payrollFileRoutes(db));
  app.route("/", notificationRoutes(db));
  app.route("/", whatsNewRoutes(db, releases));
  // RPT-01 to RPT-04: ahead of the reports, whose own routes end in a 404 for an unknown name.
  app.route("/", reportDeadlineRoutes(db));
  app.route("/", reportTrendRoutes(db));
  // DASH-01, VISIT-01 (D-173): the numbers on Today, in the office and in the consultant app.
  app.route("/", todayBoardRoutes(db));
  app.route("/", myBoardRoutes(db));
  // GOAL-01 to GOAL-05.
  app.route("/", goalRoutes(db, { art, agencyName: async (c) => (await portal(c)).agency }));
  // VISIT-16: a visit's service log as a PDF.
  app.route("/", serviceLogRoutes(db, { art, agencyName: async (c) => (await portal(c)).agency }));
  app.route("/", supervisionRoutes(db));
  app.route("/", centerRoutes(db));
  app.route("/", partnerRoutes(db));
  app.route("/", facilitySessionRoutes(db, opts.routing ?? straightLineEstimate()));
  /** CLIENT-04: visit codes start with the agency's letters; the QR code opens its card address, else its website. */
  const cardPlace: CardPlaceOf = async (c) => {
    const branding = await getPublicBranding(db, hostOf(c));
    const domains = await domainsOf(db, c.var.tenantId);
    const row = domains.find((d) => d.kind === "card") ?? domains.find((d) => d.kind === "website");
    return {
      prefix: cardPrefix(branding?.shortName, branding?.tenantSlug ?? ""),
      origin: row ? (opts.siteOrigin ?? "https://{host}").replace("{host}", row.host) : null,
    };
  };
  app.route("/", clientRoutes(db, geocoding, cardPlace));
  app.route("/", importRoutes(db, geocoding, cardPlace));
  app.route("/", renewalRoutes(db, { agencyName: async (c) => (await getPublicBranding(db, hostOf(c)))?.displayName ?? "The agency", art }));
  app.route("/", cardRoutes(db, cardPlace));
  app.route("/", clientPeopleRoutes(db, { auth, email, portal }));
  app.route("/", diagnosisRoutes(db));
  app.route("/", placeRoutes(db));
  // The staff app's own address: the host this request came through.
  const staffApp = (c: Context<Env>) => (opts.portalOrigin ?? "https://{host}").replace("{host}", hostOf(c));
  app.route("/", trainingRoutes(db, { email, storage, portal, staffApp, art }));
  app.route("/", documentRoutes(db, storage));
  app.route("/", photoRoutes(db, storage));
  app.route("/", staffDocumentRoutes(db, storage));
  app.route("/", checklistRoutes(db));
  app.route("/", directoryRoutes(db));
  app.route("/", calendarRoutes(db));
  app.route("/", expenseRoutes(db, storage));
  app.route("/", staffRoutes(db, releases, auth));
  app.route("/", searchRoutes(db));
  app.route("/", availabilityRoutes(db));
  app.route("/", seriesRoutes(db));
  app.route("/", groupRoutes(db));
  app.route("/", timeEntryRoutes(db));
  app.route("/", teamTimeRoutes(db));
  app.route("/", timeOffRoutes(db));
  // Before the visits: /visits/list is a list, not a visit's ID.
  app.route("/", approvalRoutes(db));
  app.route("/", visitRoutes(db));
  app.route("/", individualNoteRoutes(db, opts.model ?? null));
  app.route("/", visitSubmitRoutes(db));
  app.route("/", aiRoutes(db, opts.model ?? null));
  app.route("/", behaviorRoutes(db));
  app.route("/", meRoutes(db, opts.routing ?? straightLineEstimate(), opts.fieldOrigin));
  app.route("/", myClientRoutes(db));
  app.route("/", myWorkRoutes(db));
  app.route("/", teamNoteRoutes(db));
  app.route("/", checkInRoutes(db, opts.routing ?? straightLineEstimate()));
  app.route("/", syncRoutes(() => app, secret));
  app.route("/", usageRoutes(db));
  app.route("/", authorizationRoutes(db));
  app.route("/", planRoutes(db, { email, portal, art }));
  app.route("/", crisisRoutes(db));
  app.route("/", taskRoutes(db));
  app.route("/", questionRoutes(db));
  app.route("/", incidentRoutes(db));
  app.route("/", specialReportRoutes(db, { agencyName: async (c) => (await getPublicBranding(db, hostOf(c)))?.displayName ?? "The agency", art }));
  app.route("/", messageRoutes(db));
  /** WEB-03: the agency's website, where its referral form is. */
  const websiteOf = async (c: Context<Env>) => {
    const row = (await domainsOf(db, c.var.tenantId)).find((d) => d.kind === "website");
    return row ? (opts.siteOrigin ?? "https://{host}").replace("{host}", row.host) : null;
  };
  app.route("/", referralRoutes(db, { storage, email, websiteOf, cardPlace, mailBrand: async (c) => (await portal(c)).brand }));
  app.route("/", websiteMessageRoutes(db));
  app.route("/", billingRoutes(db, { agencyName: async (c) => (await getPublicBranding(db, hostOf(c)))?.displayName ?? "The agency", art }));
  app.route("/", reportRoutes(db));
  app.route("/", payrollRoutes(db, opts.payroll ?? null));
  app.route("/", phoneCallRoutes(db, opts.telephony ?? null));
  app.route(
    "/",
    calendarSyncRoutes(db, {
      calendar: opts.calendar ?? null,
      stateSecret: opts.calendarStateSecret ?? replaySecret(),
      staffOrigin: opts.staffOrigin ?? "https://{host}",
      fieldOrigin: opts.fieldOrigin ?? "https://{host}",
      background: opts.background,
    }),
  );
  app.route("/", contentRoutes(db, storage));
  app.route(
    "/",
    privatePayRoutes(db, {
      email,
      agencyName: async (c) => (await getPublicBranding(db, hostOf(c)))?.displayName ?? "The agency",
      mailBrand: async (c) => (await portal(c)).brand,
      art,
    }),
  );

  // A bad body, or a database rule the body broke, is the caller's mistake: 400 with a plain message.
  app.onError((e, c) => {
    if (e instanceof CrisisLineSame) return fail(c, 400, "CRISIS_LINE_SAME", e.message);
    if (e instanceof Invalid) return fail(c, 400, "VALIDATION", e.message);
    if (e instanceof NeedsOk) return fail(c, 409, "NEEDS_OK", e.message);
    if (e instanceof AlreadyBooked) return c.json({ error: { code: "ALREADY_BOOKED", message: e.message, details: { ...e.booked } } } satisfies ApiError, 409);
    if (e instanceof Forbidden) return fail(c, 403, "FORBIDDEN", e.message || "Only the people who publish news and library items can do this");
    if (pgCode(e) === "23505") return fail(c, 400, "DUPLICATE", "That already exists for this agency");
    if (pgCode(e) === "23503") return fail(c, 400, "VALIDATION", "That Regional Center or staff member does not exist");
    // TEN-09: the agency's data is moving to another database, and changes wait until it is there.
    if (pgCode(e) === "25006") return fail(c, 503, "MOVING", "Your agency's data is moving to its own database. Changes are paused for a few minutes. Try again soon");
    // Never log the message: a failed query's text carries its values, which can be client data.
    recordError(e, routeOf(c));
    process.stderr.write(`api error ${String(pgCode(e) ?? e.name)} on ${c.req.method} ${routeOf(c)}
`);
    return c.json({ error: { code: "INTERNAL", message: "The server could not finish this request" } }, 500);
  });

  app.notFound((c) => fail(c, 404, "NOT_FOUND", "Not found"));
  return app;
}
