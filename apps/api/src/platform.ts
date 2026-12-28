// TEN-06 to TEN-11 (D-32): the operator console's API. It answers only on the
// console's own address, only to a signed-in operator with a second factor,
// and never returns client data: agencies, addresses, settings, requests and
// counts. Platform tables are read with withOperator; each agency's counts are
// made in that agency's own scope (withTenant), one agency at a time.
import { consoleWords, terms } from "@tendline/i18n";
import { csv } from "@tendline/documents";
import { Hono, type Context } from "hono";
import { and, desc, eq, isNull, ne, sql, type SQL } from "drizzle-orm";
import {
  authSchema,
  getMailBranding,
  monthEndBytes,
  normalizeHost,
  operatorEvents,
  operatorForUser,
  operatorRequests,
  operators,
  staff,
  tenantBranding,
  tenantDomains,
  tenants,
  withOperator,
  withTenant,
  type Db,
  type Tx,
  suffixDomains,
  sessionInUse,
  storedBytes,
} from "@tendline/db";
import { addMember, type Auth } from "@tendline/auth";
import type { Releases } from "@tendline/releases";
import type { EmailAdapter } from "@tendline/adapter-email";
import type { StorageAdapter } from "@tendline/adapter-storage";
import { TENDLINE_BRAND, domainSteps, mailBrand, mailLanguage, releaseNotes, sendMail, supportAccess, type SupportAccessData } from "@tendline/mail";
import {
  BREAK_GLASS_ACCESS,
  BREAK_GLASS_HOURS,
  DOMAIN_KINDS,
  OPERATOR_EVENT_ACTIONS,
  OPERATOR_EVENT_SORT_START,
  OPERATOR_EVENT_SORTS,
  OPERATOR_REASON_MIN,
  OPERATOR_REQUEST_WAIT_HOURS,
  OPERATOR_REQUEST_KINDS,
  TENANT_FLAGS,
  TENANT_FLAGS_NOT_BUILT,
  USAGE_COUNTS,
  USAGE_MONTHS,
  type BreakGlassPage,
  type DomainKind,
  type Operator,
  type OperatorEvent,
  type OperatorEventAction,
  type OperatorEventDetail,
  type OperatorEventPage,
  type OperatorRequest,
  type OperatorRequestKind,
  type OperatorRequestState,
  type OperatorRole,
  type TenantDetail,
  type TenantFlag,
  type TenantList,
  type TenantRef,
  type TenantRow,
  type SupportLink,
  type UsagePage,
  type PlatformHealth,
  RESTORE_TEST_BACKDATE_DAYS,
  RESTORE_TEST_EVERY_DAYS,
  WORKER_LATE_MINUTES,
  type UsageRow,
  type WalkthroughList,
  type WalkthroughRequest,
  cleanZone,
  isReservedSlug,
  tenantFlagOn,
  listPage,
  listSize,
  listSort,
} from "@tendline/contracts";
import { fail, pgCode, UUID } from "./http.ts";
import { Invalid } from "./parse.ts";
import { platformCourseRoutes } from "./platform-courses.ts";
import { newToken, TICKET_MS, tokenHash } from "./support.ts";
import { platformReleases } from "./releases.ts";
import { checkDns, cleanHost, edgeOf, HOST, setupRow, type CheckResult, type DnsLookup } from "./domains.ts";

type PlatformEnv = { Variables: { operator: Operator } };

export interface PlatformOptions {
  auth?: Auth | undefined;
  /** The console's address. Without it every platform route answers 404. */
  consoleHost: string | null;
  hostOf: (c: Context) => string;
  /** DEV and tests only: an operator named in X-Tendline-Dev-Operator, when there is no session. */
  devNoAuth: boolean;
  requireMfa: boolean;
  /** PLAT-01 automatic logoff: minutes without use before a console session ends. */
  idleMinutes: number;
  email: EmailAdapter;
  /** LMS-10: where the files of Tendline's own courses are kept. */
  storage: StorageAdapter;
  /** How a link to an agency's staff app is written, with {host}. Default https://{host}. */
  staffOrigin?: string | undefined;
  /** TEN-02: the address agency domains point their CNAME at. Without it only .localhost addresses verify. */
  edgeHost?: string | undefined;
  /** TEN-02: how a DNS check looks records up. */
  dns: DnsLookup;
  /** TEN-08: which paid add-ons have a provider on this server (a model, a phone system, a payroll service). */
  providers?: Partial<Record<TenantFlag, boolean>>;
  /** REL-17: what changed in each release. */
  releases: Releases;
  /** TENDLINE_ENV, for "where it runs" on Releases. */
  environment?: string | undefined;
}

const SLUG = /^[a-z0-9][a-z0-9-]{1,30}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DAY_MS = 86_400_000;

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const iso = (d: Date | string | null) => (d === null ? null : new Date(d).toISOString());

/** The first day of a month, and of the next, for "YYYY-MM". */
function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return { from: `${month}-01`, to: `${next}-01` };
}

/** This month and the ones before it, newest first. */
function recentMonths(now: Date, count: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

/** TEN-11: one row per agency and the total, the page's columns; bytes as whole numbers, empty when not recorded. */
export function usageCsv(page: UsagePage): string {
  const w = consoleWords.usage;
  const cols = w.columns(page.filesToday);
  const row = (name: string, x: Omit<UsageRow, "tenant">) => [name, ...USAGE_COUNTS.map((k) => x[k])];
  return csv(
    [cols.tenant, ...USAGE_COUNTS.map((k) => (k === "fileBytes" ? w.csvBytes(cols[k]) : cols[k]))],
    [...page.items.map((x) => row(x.tenant.name, x)), row(w.total, page.totals)],
  );
}

function requestState(r: { decision: string | null; endsAt: Date | null; endedAt: Date | null; kind: string }, now: Date): OperatorRequestState {
  if (r.decision === null) return "waiting";
  if (r.decision === "declined" || r.decision === "withdrawn" || r.decision === "expired") return r.decision;
  if (r.kind !== "break_glass") return "approved";
  if (r.endedAt || (r.endsAt && r.endsAt <= now)) return "ended";
  return "running";
}

export function platformRoutes(db: Db, opts: PlatformOptions) {
  const r = new Hono<PlatformEnv>();
  const consoleHost = opts.consoleHost ? normalizeHost(opts.consoleHost) : null;
  /*
   * TEN-02, MKT-01: Tendline's own names, which Caddy answers before it asks
   * which agency a host belongs to. The apex is the console's name without
   * `console.` and an environment label (console.dev.tendline.app gives
   * tendline.app). The apex itself, and any name under it made only of reserved
   * words (www, dev, staging, console, www.dev, ...), is never an agency's, in
   * any environment. app.tk.dev.tendline.app is fine: `tk` is an agency.
   */
  const apex = (() => {
    if (!consoleHost) return null;
    const site = consoleHost.replace(/^console\./, "");
    const labels = site.split(".");
    return labels.length > 2 ? labels.slice(-2).join(".") : site;
  })();
  const isPlatformHost = (host: string) =>
    !!apex && (host === apex || (host.endsWith(`.${apex}`) && host.slice(0, -apex.length - 1).split(".").every(isReservedSlug)));
  /**
   * TEN-02: the names every agency gets under Tendline's: the console's name
   * without `console.` (console.dev.tendline.app gives dev.tendline.app, and
   * console.localhost gives localhost). Null when the console has no such name.
   */
  const agencySuffix = consoleHost?.startsWith("console.") ? consoleHost.slice("console.".length) : null;
  /** TEN-02: an address under Tendline's own name (app.tk.tendline.app), which every agency gets. Any other is the agency's own domain. */
  const underTendline = (host: string) => !!apex && (host === apex || host.endsWith(`.${apex}`));

  /** The operator behind a console session, or "mfa" when they have no second factor yet. */
  const signedInOperator = async (c: Context): Promise<Operator | "mfa" | "idle" | null> => {
    if (!opts.auth) return null;
    const found = await opts.auth.api.getSession({ headers: c.req.raw.headers }).catch(() => null);
    if (!found || found.session.activeOrganizationId) return null;
    // PLAT-01 automatic logoff, as on the office app.
    if (!(await sessionInUse(db, found.session.id, opts.idleMinutes, "console"))) return "idle";
    const op = await operatorForUser(db, found.user.id);
    if (!op) return null;
    if (opts.requireMfa && !found.user.twoFactorEnabled) return "mfa";
    return { id: op.id, name: found.user.name, email: found.user.email, roles: op.roles as OperatorRole[] };
  };

  /** DEV and tests only: the operator a header names. */
  const namedOperator = async (id: string): Promise<Operator | null> => {
    const [row] = await withOperator(db, id, (tx) =>
      tx.select({ id: operators.id, name: operators.name, email: operators.email, roles: operators.roles }).from(operators).where(and(eq(operators.id, id), eq(operators.active, true))),
    );
    return row ?? null;
  };

  r.use("/*", async (c, next) => {
    if (!consoleHost || normalizeHost(opts.hostOf(c)) !== consoleHost) return fail(c, 404, "NOT_FOUND", "Not found");
    const session = await signedInOperator(c);
    if (session === "mfa") return fail(c, 403, "MFA_REQUIRED", "Turn on two-step sign-in to continue");
    if (session === "idle") return fail(c, 401, "SIGNED_OUT_IDLE", `Signed out after ${opts.idleMinutes} minutes without use. Sign in again`);
    let who = session;
    if (!who && opts.devNoAuth) {
      const named = c.req.header("x-tendline-dev-operator");
      if (named && UUID.test(named)) who = await namedOperator(named);
    }
    if (!who) return fail(c, 401, "AUTH_REQUIRED", "Sign in required");
    c.set("operator", who);
    c.header("Cache-Control", "private, no-store");
    await next();
  });

  const admin = (c: Context<PlatformEnv>) => c.var.operator.roles.includes("platform_admin");
  const asOperator = <T>(c: Context<PlatformEnv>, fn: (tx: Tx) => Promise<T>) => withOperator(db, c.var.operator.id, fn);
  /** TEN-06: one row in the operator audit log, in the same transaction as the change it records. Never client data. */
  const logEvent = (tx: Tx, c: Context<PlatformEnv>, action: OperatorEventAction, tenantId: string | null, detail: OperatorEventDetail = {}) =>
    tx.insert(operatorEvents).values({ operatorId: c.var.operator.id, action, tenantId, detail });

  // ---------------------------------------------------------------------------
  // Counts, made in each agency's own scope.

  /**
   * Last staff sign-in per agency, and how many staff signed in during a window. Read from each
   * agency's audit log, which keeps every sign-in: sessions end on sign-out, suspension,
   * deactivation and password reset, so counting sessions loses people who really signed in.
   */
  const sessionActivity = async (tenantIds: string[], since: Date, until: Date = new Date(Date.now() + DAY_MS)) => {
    const out = new Map<string, { last: string | null; people: number }>();
    for (const tenantId of tenantIds) {
      const [row] = await withTenant(db, { tenantId }, (tx) =>
        tx.execute<{ last: string | null; people: number }>(sql`
          select max(at) as last,
                 count(distinct actor_id) filter (where at >= ${since.toISOString()}::timestamptz and at < ${until.toISOString()}::timestamptz)::int as people
          from app.audit_events where action = 'sign_in' and actor_type = 'staff' and actor_id is not null`),
      );
      out.set(tenantId, { last: row?.last ?? null, people: row?.people ?? 0 });
    }
    return out;
  };

  const agencyCounts = (tenantId: string) =>
    withTenant(db, { tenantId }, async (tx) => {
      const [row] = await tx.execute<{ staff: number; clients: number }>(sql`
        select (select count(*) from app.staff where active)::int as staff,
               (select count(*) from app.clients where status = 'active')::int as clients`);
      return row!;
    });

  /**
   * One agency's counts for a month. Files stored is the size now for the month
   * under way; for a past month, the size the worker recorded at its end (0105),
   * 0 for an agency added after it, and null when nothing was recorded.
   */
  const usageOf = async (tenantId: string, month: string, filesToday: boolean, addedAfter: boolean): Promise<Omit<UsageRow, "tenant" | "activeStaff">> => {
    const { from, to } = monthRange(month);
    return withTenant(db, { tenantId }, async (tx) => {
      const [row] = await tx.execute<{ visits: number; notes: number; trips: number; texts: number }>(sql`
        select (select count(*) from app.visits where status <> 'cancelled' and scheduled_start >= ${from}::date and scheduled_start < ${to}::date)::int as visits,
               (select count(*) from app.individual_notes where submitted_at >= ${from}::date and submitted_at < ${to}::date)::int as notes,
               (select count(*) from app.trips where created_at >= ${from}::date and created_at < ${to}::date)::int as trips,
               (select count(*) from app.texts_sent where sent_at >= ${from}::date and sent_at < ${to}::date)::int as texts`);
      const fileBytes = filesToday ? await storedBytes(tx) : ((await monthEndBytes(tx, month)) ?? (addedAfter ? 0 : null));
      return { visits: row!.visits, notesSigned: row!.notes, routeLookups: row!.trips, textsSent: row!.texts, fileBytes };
    });
  };

  /** TEN-11: the Usage page for a month offered, or for this month. */
  const usagePage = async (c: Context<PlatformEnv>): Promise<UsagePage> => {
    const months = recentMonths(new Date(), USAGE_MONTHS);
    const asked = c.req.query("month");
    const month = asked && months.includes(asked) ? asked : months[0]!;
    const filesToday = month === months[0];
    const { from, to } = monthRange(month);
    const end = new Date(`${to}T00:00:00Z`);
    const list = await asOperator(c, (tx) => tx.select().from(tenants).where(sql`${tenants.status} <> 'closed'`).orderBy(tenants.name));
    const activity = await sessionActivity(list.map((t) => t.id), new Date(`${from}T00:00:00Z`), end);
    const items: UsageRow[] = [];
    for (const t of list) items.push({ tenant: tenantRef(t), activeStaff: activity.get(t.id)?.people ?? 0, ...(await usageOf(t.id, month, filesToday, t.createdAt >= end)) });
    const sum = (k: "activeStaff" | "visits" | "notesSigned" | "routeLookups" | "textsSent") => items.reduce((n, x) => n + x[k], 0);
    const files = items.map((x) => x.fileBytes);
    return {
      month,
      months,
      filesToday,
      items,
      totals: {
        activeStaff: sum("activeStaff"),
        visits: sum("visits"),
        notesSigned: sum("notesSigned"),
        fileBytes: files.every((n) => n !== null) ? files.reduce<number>((n, x) => n + x!, 0) : null,
        routeLookups: sum("routeLookups"),
        textsSent: sum("textsSent"),
      },
    };
  };

  // ---------------------------------------------------------------------------
  // Reading platform rows.

  const tenantRef = (t: { id: string; slug: string; name: string }): TenantRef => ({ id: t.id, slug: t.slug, name: t.name });

  /**
   * TEN-10: a request nobody answered within OPERATOR_REQUEST_WAIT_HOURS ends as
   * expired, and is logged (0106). Called before every read or change of
   * requests, as running access ends by time when it is read.
   */
  const expireWaiting = (tx: Tx) => tx.execute(sql`select platform.expire_operator_requests()`);

  const listRequests = async (tx: Tx, where: SQL): Promise<OperatorRequest[]> => {
    await expireWaiting(tx);
    const rows = await tx.execute<{
      id: string; tenant_id: string; slug: string; tenant_name: string; kind: OperatorRequestKind; reason: string; ticket: string | null;
      access: "read" | "write" | null; hours: number | null; requested_by: string; requester: string; requested_at: string;
      decision: "approved" | "declined" | null; decided_by: string | null; decider: string | null; decided_at: string | null; ends_at: string | null; ended_at: string | null;
    }>(sql`
      select r.id, r.tenant_id, t.slug, t.name as tenant_name, r.kind, r.reason, r.ticket, r.access, r.hours,
             r.requested_by, a.name as requester, r.requested_at, r.decision, r.decided_by, d.name as decider, r.decided_at, r.ends_at, r.ended_at
      from platform.operator_requests r
      join platform.tenants t on t.id = r.tenant_id
      join platform.operators a on a.id = r.requested_by
      left join platform.operators d on d.id = r.decided_by
      where ${where}
      order by r.requested_at desc
      limit 100`);
    const now = new Date();
    return rows.map((x) => ({
      id: x.id,
      tenant: { id: x.tenant_id, slug: x.slug, name: x.tenant_name },
      kind: x.kind,
      reason: x.reason,
      ticket: x.ticket,
      access: x.access,
      hours: x.hours,
      requestedBy: { id: x.requested_by, name: x.requester },
      requestedAt: iso(x.requested_at)!,
      decidedBy: x.decided_by ? { id: x.decided_by, name: x.decider ?? "" } : null,
      decidedAt: iso(x.decided_at),
      endsAt: iso(x.ends_at),
      endedAt: iso(x.ended_at),
      state: requestState({ decision: x.decision, endsAt: x.ends_at ? new Date(x.ends_at) : null, endedAt: x.ended_at ? new Date(x.ended_at) : null, kind: x.kind }, now),
    }));
  };

  const rowsFor = async (c: Context<PlatformEnv>) => {
    const { list, domains } = await asOperator(c, async (tx) => ({
      list: await tx.select().from(tenants).orderBy(tenants.name),
      domains: await tx.select().from(tenantDomains).orderBy(desc(tenantDomains.isPrimary), tenantDomains.host),
    }));
    const activity = await sessionActivity(list.filter((t) => t.status !== "closed").map((t) => t.id), new Date(Date.now() - 7 * DAY_MS));
    const items: TenantRow[] = [];
    for (const t of list) {
      const mine = domains.filter((d) => d.tenantId === t.id);
      const main = mine.find((d) => d.kind === "app") ?? mine[0] ?? null;
      const counts = t.status === "closed" ? { staff: 0, clients: 0 } : await agencyCounts(t.id);
      items.push({
        ...tenantRef(t),
        status: t.status,
        placement: t.placement,
        host: main?.host ?? null,
        otherHosts: mine.filter((d) => d !== main).map((d) => d.host),
        customDomain: mine.some((d) => !underTendline(d.host)),
        wentLiveAt: iso(t.wentLiveAt),
        activeStaff: counts.staff,
        activeClients: counts.clients,
        lastActivity: iso(activity.get(t.id)?.last ?? null),
      });
    }
    return { items, activity };
  };

  const detailOf = async (c: Context<PlatformEnv>, id: string): Promise<TenantDetail | null> => {
    const found = await asOperator(c, async (tx) => {
      const [t] = await tx.select().from(tenants).where(eq(tenants.id, id));
      if (!t) return null;
      const domains = await tx.select().from(tenantDomains).where(eq(tenantDomains.tenantId, id)).orderBy(tenantDomains.kind, desc(tenantDomains.isPrimary), tenantDomains.host);
      const [b] = await tx.select().from(tenantBranding).where(eq(tenantBranding.tenantId, id));
      const requests = await listRequests(tx, sql`r.tenant_id = ${id} and r.kind in ('suspend', 'resume')`);
      return { t, domains, b, requests };
    });
    if (!found) return null;
    const { t, domains, b, requests } = found;
    const edge = await edgeOf(opts.edgeHost, opts.dns);
    const activity = await sessionActivity([id], new Date(Date.now() - 7 * DAY_MS));
    const counts = await agencyCounts(id);
    const [owners] = await withTenant(db, { tenantId: id }, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from app.staff where active and 'owner' = any(roles)`),
    );
    const main = domains.find((d) => d.kind === "app") ?? domains[0] ?? null;
    const tokens = (b?.theme as { tokens?: Record<string, string> } | undefined)?.tokens ?? {};
    return {
      ...tenantRef(t),
      status: t.status,
      placement: t.placement,
      databaseRef: t.databaseRef,
      movingSince: t.movingSince?.toISOString() ?? null,
      host: main?.host ?? null,
      otherHosts: domains.filter((d) => d !== main).map((d) => d.host),
      customDomain: domains.some((d) => !underTendline(d.host)),
      wentLiveAt: iso(t.wentLiveAt),
      activeStaff: counts.staff,
      activeClients: counts.clients,
      lastActivity: iso(activity.get(id)?.last ?? null),
      plan: t.plan,
      defaultLanguage: t.defaultLanguage,
      timeZone: t.timeZone,
      createdAt: iso(t.createdAt)!,
      flags: Object.fromEntries(TENANT_FLAGS.map((f) => [f, tenantFlagOn(t.featureFlags, f)])) as Record<TenantFlag, boolean>,
      noProvider: TENANT_FLAGS.filter((f) => opts.providers?.[f] === false),
      domains: domains.map((d) => setupRow(d, edge, apex)),
      branding: { displayName: b?.displayName ?? t.name, shortName: b?.shortName ?? null, primary: tokens["--color-primary"] ?? tokens.primary ?? null, mark: b?.mark ?? null },
      owners: owners!.n,
      requests,
    };
  };

  // ---------------------------------------------------------------------------
  // Routes.

  // PLAT-01 automatic logoff: the browser says the person is still working (typing, scrolling) between page loads. The sign-in check has already marked the session used.
  r.post("/still-here", (c) => c.body(null, 204));

  r.get("/me", (c) => c.json(c.var.operator));

  r.get("/tenants", async (c) => {
    const { items, activity } = await rowsFor(c);
    const body: TenantList = {
      items,
      live: items.filter((t) => t.status === "active").length,
      settingUp: items.filter((t) => t.status === "onboarding").length,
      activeStaff7d: [...activity.values()].reduce((n, a) => n + a.people, 0),
    };
    return c.json(body);
  });

  // TEN-07: a new agency, ready to set up. It goes live once it has an address and an Owner.
  r.post("/tenants", async (c) => {
    if (!admin(c)) return fail(c, 403, "FORBIDDEN", "Only a platform admin can add an agency");
    const raw = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const slug = text(raw.slug).toLowerCase();
    const name = text(raw.name);
    const lang = raw.defaultLanguage === "es" ? "es" : "en";
    const zone = text(raw.timeZone) || "America/Los_Angeles";
    if (!name) throw new Invalid("Enter the agency's name");
    if (!SLUG.test(slug)) throw new Invalid("The short name uses 2 to 31 lowercase letters, numbers and dashes, and starts with a letter or number");
    if (isReservedSlug(slug)) throw new Invalid(`"${slug}" is kept for Tendline's own addresses. Choose another short name`);
    if (!cleanZone(zone) || zone === "UTC") throw new Invalid("Choose a time zone such as America/Los_Angeles");
    try {
      const id = await asOperator(c, async (tx) => {
        const [t] = await tx.insert(tenants).values({ slug, name, defaultLanguage: lang, timeZone: zone }).returning({ id: tenants.id });
        await tx.insert(tenantBranding).values({ tenantId: t!.id, displayName: name });
        await tx.insert(authSchema.organization).values({ id: t!.id, name, slug });
        await tx.update(tenants).set({ authOrgId: t!.id }).where(eq(tenants.id, t!.id));
        // TEN-02: the staff app, consultant app, portal and website answer on
        // Tendline's own names from the start, as the import gives seeded
        // agencies. Tendline's wildcard covers them, so no DNS check is needed.
        // The agency's own domains are added later, one by one. They come
        // with the agency, so "Added the agency" is their row in the log, and names them.
        const made = agencySuffix ? suffixDomains(slug, agencySuffix) : [];
        await logEvent(tx, c, "tenant_created", t!.id, made.length ? { hosts: made.map((d) => d.host) } : {});
        for (const d of made) {
          await tx.insert(tenantDomains).values({ tenantId: t!.id, host: d.host, kind: d.kind, isPrimary: true, verifiedAt: new Date(), checkedAt: new Date(), checkState: "connected" });
        }
        return t!.id;
      });
      return c.json(await detailOf(c, id), 201);
    } catch (e) {
      if (pgCode(e) === "23505") throw new Invalid("Another agency already uses that short name");
      throw e;
    }
  });

  r.get("/tenants/:id", async (c) => {
    // The console's page address names the agency by its short name; other calls use the id.
    const key = c.req.param("id");
    let id: string | null = UUID.test(key) ? key : null;
    if (!id && SLUG.test(key)) {
      const [t] = await asOperator(c, (tx) => tx.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, key)));
      id = t?.id ?? null;
    }
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const detail = await detailOf(c, id);
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // TEN-06, TEN-08: name, plan, add-ons, and going live. Suspending goes through a second operator.
  r.patch("/tenants/:id", async (c) => {
    if (!admin(c)) return fail(c, 403, "FORBIDDEN", "Only a platform admin can change an agency");
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
    const current = await detailOf(c, id);
    if (!current) return fail(c, 404, "NOT_FOUND", "Not found");
    const raw = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const set: Partial<typeof tenants.$inferInsert> = {};
    if ("name" in raw) {
      const name = text(raw.name);
      if (!name) throw new Invalid("Enter the agency's name");
      set.name = name;
    }
    if ("plan" in raw) set.plan = text(raw.plan) || null;
    if ("flags" in raw) {
      const flags = raw.flags as Record<string, unknown> | null;
      if (!flags || typeof flags !== "object") throw new Invalid("Send the add-ons as true or false");
      const next: Record<string, boolean> = { ...current.flags };
      for (const [k, v] of Object.entries(flags)) {
        if (!(TENANT_FLAGS as readonly string[]).includes(k) || typeof v !== "boolean") throw new Invalid(`Unknown add-on: ${k}`);
        if (v && TENANT_FLAGS_NOT_BUILT.includes(k as TenantFlag)) throw new Invalid(`${k} is not built yet, so it stays off`);
        next[k] = v;
      }
      set.featureFlags = next;
    }
    if ("status" in raw) {
      if (raw.status === "active" && current.status === "onboarding") {
        if (!current.domains.some((d) => d.kind === "app" && d.verifiedAt)) throw new Invalid("Add and connect the staff app address before going live");
        if (current.owners === 0) throw new Invalid("Invite the agency's first Owner before going live");
        set.status = "active";
        set.wentLiveAt = new Date();
      } else if (raw.status !== current.status) {
        throw new Invalid("An agency goes live from setting up. Suspending needs a second operator");
      }
    }
    if (Object.keys(set).length) {
      await asOperator(c, async (tx) => {
        await tx.update(tenants).set(set).where(eq(tenants.id, id));
        // One audit row per thing that changed; a value sent again unchanged is not a change.
        if (set.name !== undefined && set.name !== current.name) await logEvent(tx, c, "tenant_renamed", id, { from: current.name, to: set.name });
        if (set.plan !== undefined && set.plan !== current.plan) await logEvent(tx, c, "plan_changed", id, { from: current.plan, to: set.plan });
        for (const f of TENANT_FLAGS) {
          const on = set.featureFlags?.[f];
          if (on !== undefined && on !== current.flags[f]) await logEvent(tx, c, "flag_changed", id, { flag: f, on });
        }
        if (set.status === "active") await logEvent(tx, c, "went_live", id, { hosts: current.domains.filter((d) => d.verifiedAt).map((d) => d.host) });
      });
    }
    return c.json(await detailOf(c, id));
  });

  // TEN-02: an address for one of the agency's apps. The first of a kind is its main one.
  r.post("/tenants/:id/domains", async (c) => {
    if (!admin(c)) return fail(c, 403, "FORBIDDEN", "Only a platform admin can change addresses");
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
    const raw = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const host = cleanHost(raw.host);
    const kind = raw.kind as DomainKind;
    if (!HOST.test(host)) throw new Invalid("Enter an address such as app.agency.org, without https://");
    if (!(DOMAIN_KINDS as readonly string[]).includes(kind)) throw new Invalid("Choose which app the address opens");
    if (isPlatformHost(host)) throw new Invalid("That address is one of Tendline's own (the console or the Tendline website)");
    let added: string;
    try {
      added = await asOperator(c, async (tx) => {
        const [t] = await tx.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, id));
        if (!t) throw new Invalid("Not found");
        const [held] = await tx.select({ id: tenantDomains.id }).from(tenantDomains).where(and(eq(tenantDomains.host, host), ne(tenantDomains.tenantId, id), sql`${tenantDomains.verifiedAt} is not null`));
        if (held) throw new Invalid("Another agency or app already uses that address");
        const [first] = await tx.select({ id: tenantDomains.id }).from(tenantDomains).where(and(eq(tenantDomains.tenantId, id), eq(tenantDomains.kind, kind), eq(tenantDomains.isPrimary, true)));
        const local = host.endsWith(".localhost");
        const [row] = await tx
          .insert(tenantDomains)
          .values({ tenantId: id, host, kind, isPrimary: !first, ...(local ? { verifiedAt: new Date(), checkedAt: new Date(), checkState: "connected" as const } : {}) })
          .returning({ id: tenantDomains.id });
        await logEvent(tx, c, "domain_added", id, { host, domainKind: kind });
        return row!.id;
      });
    } catch (e) {
      if (pgCode(e) === "23505") throw new Invalid("Another agency or app already uses that address");
      throw e;
    }
    // The new address's id, so the console opens its setup steps.
    return c.json({ ...(await detailOf(c, id))!, addedDomainId: added }, 201);
  });

  const domainOf = (c: Context<PlatformEnv>, domainId: string) =>
    asOperator(c, async (tx) => (await tx.select().from(tenantDomains).where(eq(tenantDomains.id, domainId)))[0] ?? null);

  r.post("/domains/:id/primary", async (c) => {
    if (!admin(c)) return fail(c, 403, "FORBIDDEN", "Only a platform admin can change addresses");
    const domainId = c.req.param("id");
    const d = UUID.test(domainId) ? await domainOf(c, domainId) : null;
    if (!d) return fail(c, 404, "NOT_FOUND", "Not found");
    if (!d.verifiedAt) throw new Invalid("Connect the address before making it the main one: links would lead nowhere");
    await asOperator(c, async (tx) => {
      await tx.update(tenantDomains).set({ isPrimary: false }).where(and(eq(tenantDomains.tenantId, d.tenantId), eq(tenantDomains.kind, d.kind)));
      await tx.update(tenantDomains).set({ isPrimary: true }).where(eq(tenantDomains.id, d.id));
      await logEvent(tx, c, "domain_made_main", d.tenantId, { host: d.host, domainKind: d.kind });
    });
    return c.json(await detailOf(c, d.tenantId));
  });

  r.delete("/domains/:id", async (c) => {
    if (!admin(c)) return fail(c, 403, "FORBIDDEN", "Only a platform admin can change addresses");
    const domainId = c.req.param("id");
    const d = UUID.test(domainId) ? await domainOf(c, domainId) : null;
    if (!d) return fail(c, 404, "NOT_FOUND", "Not found");
    const detail = await detailOf(c, d.tenantId);
    if (detail?.status === "active" && d.kind === "app" && d.verifiedAt && !detail.domains.some((x) => x.kind === "app" && x.verifiedAt && x.id !== d.id)) {
      throw new Invalid("A live agency keeps at least one working staff app address");
    }
    await asOperator(c, async (tx) => {
      await tx.delete(tenantDomains).where(eq(tenantDomains.id, d.id));
      await logEvent(tx, c, "domain_removed", d.tenantId, { host: d.host, domainKind: d.kind });
      // The next address of the kind becomes the main one.
      if (d.isPrimary) {
        const [next] = await tx
          .select({ id: tenantDomains.id })
          .from(tenantDomains)
          .where(and(eq(tenantDomains.tenantId, d.tenantId), eq(tenantDomains.kind, d.kind)))
          .orderBy(sql`${tenantDomains.verifiedAt} is not null desc`, tenantDomains.createdAt)
          .limit(1);
        if (next) await tx.update(tenantDomains).set({ isPrimary: true }).where(eq(tenantDomains.id, next.id));
      }
    });
    return c.json(await detailOf(c, d.tenantId));
  });

  // TEN-02: the same DNS check as the agency's Settings: Domains: the TXT token and a CNAME (or A) to the edge.
  // A .localhost address needs no DNS. Only a check an operator asked for, or one that connects the address, is logged.
  r.post("/domains/:id/check", async (c) => {
    if (!admin(c)) return fail(c, 403, "FORBIDDEN", "Only a platform admin can change addresses");
    const domainId = c.req.param("id");
    const d = UUID.test(domainId) ? await domainOf(c, domainId) : null;
    if (!d) return fail(c, 404, "NOT_FOUND", "Not found");
    const manual = ((await c.req.json().catch(() => ({}))) as { manual?: unknown }).manual === true;
    const edge = await edgeOf(opts.edgeHost, opts.dns);
    if (!d.verifiedAt) {
      const [held] = await asOperator(c, (tx) =>
        tx.select({ id: tenantDomains.id }).from(tenantDomains).where(and(eq(tenantDomains.host, d.host), ne(tenantDomains.id, d.id), sql`${tenantDomains.verifiedAt} is not null`)),
      );
      const taken: CheckResult = { state: "wrong", problems: [{ code: "taken", found: null }] };
      let result: CheckResult = held ? taken : d.host.endsWith(".localhost") ? { state: "connected", problems: [] } : await checkDns(d.host, d.verifyToken, edge, opts.dns);
      const save = (res: CheckResult) =>
        asOperator(c, async (tx) => {
          await tx
            .update(tenantDomains)
            .set({ checkedAt: new Date(), checkState: res.state, checkProblems: res.problems, ...(res.state === "connected" ? { verifiedAt: new Date() } : {}) })
            .where(eq(tenantDomains.id, d.id));
          if (manual) await logEvent(tx, c, "domain_checked", d.tenantId, { host: d.host, domainKind: d.kind, state: res.state });
          if (res.state === "connected") await logEvent(tx, c, "domain_verified", d.tenantId, { host: d.host, domainKind: d.kind });
        });
      try {
        await save(result);
      } catch (e) {
        // Another agency verified the same address a moment ago.
        if (pgCode(e) !== "23505") throw e;
        result = taken;
        await save(result);
      }
    } else if (manual) {
      await asOperator(c, (tx) => logEvent(tx, c, "domain_checked", d.tenantId, { host: d.host, domainKind: d.kind, state: "connected" }));
    }
    return c.json(setupRow((await domainOf(c, d.id))!, edge, apex));
  });

  // TEN-02: "Send to IT": the records for one address, emailed in the agency's look. At most 5 an hour for one address.
  r.post("/domains/:id/send", async (c) => {
    if (!admin(c)) return fail(c, 403, "FORBIDDEN", "Only a platform admin can change addresses");
    const domainId = c.req.param("id");
    const d = UUID.test(domainId) ? await domainOf(c, domainId) : null;
    if (!d) return fail(c, 404, "NOT_FOUND", "Not found");
    const to = text(((await c.req.json().catch(() => ({}))) as { email?: unknown }).email).toLowerCase();
    if (!EMAIL.test(to) || to.length > 254) throw new Invalid("Type their email address, like it@agency.org");
    const [sent] = await asOperator(c, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from platform.operator_events
        where action = 'domain_steps_sent' and tenant_id = ${d.tenantId}::uuid and detail->>'host' = ${d.host} and at > now() - interval '1 hour'`),
    );
    if (sent!.n >= 5) return fail(c, 429, "TOO_MANY", "The steps for this address were sent 5 times in the last hour. Try again later");
    const records = setupRow(d, await edgeOf(opts.edgeHost, opts.dns), apex).records;
    if (!records.length) throw new Invalid("This address needs no records");
    const detail = await detailOf(c, d.tenantId);
    const appHost = detail?.domains.find((x) => x.kind === "app" && x.isPrimary && x.verifiedAt)?.host;
    const branding = appHost ? await getMailBranding(db, appHost) : null;
    const brand = mailBrand(
      branding ?? { displayName: detail?.branding.displayName ?? "", shortName: null, theme: {}, defaultLanguage: detail?.defaultLanguage ?? "en", crisisLineNumber: null, supportPhone: null, supportEmail: null, mainPhone: null, mailingAddress: null },
    );
    await sendMail(opts.email, domainSteps, { agency: brand.name, host: d.host, records }, { to, brand, language: mailLanguage(detail?.defaultLanguage ?? null) });
    await asOperator(c, (tx) => logEvent(tx, c, "domain_steps_sent", d.tenantId, { host: d.host, domainKind: d.kind }));
    return c.body(null, 204);
  });

  // TEN-07: the agency's first Owner gets a staff record and an email to set a password on the agency's own address.
  r.post("/tenants/:id/owner", async (c) => {
    if (!admin(c)) return fail(c, 403, "FORBIDDEN", "Only a platform admin can invite an Owner");
    const auth = opts.auth;
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
    const detail = await detailOf(c, id);
    if (!detail) return fail(c, 404, "NOT_FOUND", "Not found");
    const raw = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const name = text(raw.name);
    const email = text(raw.email).toLowerCase();
    if (!name) throw new Invalid("Enter the Owner's name");
    if (!EMAIL.test(email)) throw new Invalid("Enter the Owner's email address");
    const appHost = detail.domains.find((d) => d.kind === "app" && d.isPrimary)?.host;
    if (!appHost) throw new Invalid("Add the staff app address first: the email links to it");
    const staffId = await withTenant(db, { tenantId: id }, async (tx) => {
      const [found] = await tx.select({ id: staff.id, roles: staff.roles }).from(staff).where(eq(staff.email, email));
      if (found) {
        if (!found.roles.includes("owner")) await tx.update(staff).set({ roles: [...found.roles, "owner"], active: true }).where(eq(staff.id, found.id));
        return found.id;
      }
      const [made] = await tx.insert(staff).values({ name, email, roles: ["owner"], title: terms(detail.defaultLanguage).staffRole.owner }).returning({ id: staff.id });
      return made!.id;
    });
    if (auth) {
      const userId = await addMember(auth, db, { tenantId: id, email, name, role: "staff" });
      await withTenant(db, { tenantId: id }, (tx) => tx.update(staff).set({ userId }).where(eq(staff.id, staffId)));
      const origin = (opts.staffOrigin ?? "https://{host}").replace("{host}", appHost);
      // The emailed link is written from this host, so it carries the staff app's port in local dev.
      const linkHost = new URL(origin).host;
      const headers = new Headers({ host: linkHost, "x-forwarded-host": linkHost, origin });
      await auth.api.requestPasswordReset({ body: { email }, headers, request: new Request(`${origin}/api/v1/auth/request-password-reset`, { method: "POST", headers }) });
    }
    await withTenant(db, { tenantId: id }, (tx) =>
      tx.execute(sql`insert into app.audit_events (actor_id, actor_type, action, entity, entity_id, detail)
        values (${c.var.operator.id}, 'platform', 'create', 'staff', ${staffId}, ${JSON.stringify({ operator: c.var.operator.name, invited: "owner" })}::jsonb)`),
    );
    // C10: who was invited, so the console's log reads on its own. An Owner is the agency's staff, never a client.
    await asOperator(c, (tx) => logEvent(tx, c, "owner_invited", id, { name, email }));
    return c.json(await detailOf(c, id), 201);
  });

  // TEN-11: counts per agency for one month. For support and capacity, not for billing agencies.
  // MKT-07: walkthroughs asked for on Tendline's own website, newest first.
  r.get("/walkthroughs", async (c) => {
    const body = await asOperator(c, async (tx) => {
      const rows = await tx.execute<{
        id: string; name: string; email: string; phone: string | null; agency: string; message: string | null;
        received_at: Date | string; answered_at: Date | string | null; answered_by: string | null;
      }>(sql`select w.id, w.name, w.email, w.phone, w.agency, w.message, w.received_at, w.answered_at, o.name as answered_by
        from platform.walkthrough_requests w left join platform.operators o on o.id = w.answered_by
        order by w.received_at desc limit 200`);
      const [count] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from platform.walkthrough_requests where answered_at is null`);
      const iso = (d: Date | string) => new Date(d).toISOString();
      const items: WalkthroughRequest[] = rows.map((w) => ({
        id: w.id,
        name: w.name,
        email: w.email,
        phone: w.phone,
        agency: w.agency,
        message: w.message,
        receivedAt: iso(w.received_at),
        answered: w.answered_at ? { at: iso(w.answered_at), by: w.answered_by ?? "An operator" } : null,
      }));
      return { items, waiting: count?.n ?? 0 } satisfies WalkthroughList;
    });
    return c.json(body);
  });

  // MKT-07: someone has written back. Once marked, it stays marked.
  r.post("/walkthroughs/:id/answered", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
    const done = await asOperator(c, async (tx) => {
      const rows = await tx.execute<{ id: string; agency: string }>(sql`update platform.walkthrough_requests set answered_by = ${c.var.operator.id}, answered_at = now()
        where id = ${id} and answered_at is null returning id, agency`);
      if (rows.length) await logEvent(tx, c, "walkthrough_answered", null, { agency: rows[0]!.agency });
      return rows;
    });
    if (!done.length) return fail(c, 409, "ALREADY_ANSWERED", "Someone already marked this request answered, or it is gone");
    return c.body(null, 204);
  });

  // LMS-10: Tendline's own courses, built here and sent to agencies.
  r.route("/courses", platformCourseRoutes(db, opts.storage));

  // REL-17: every release and what changed in it, with what only operators see.
  r.get("/releases", async (c) => c.json(await asOperator(c, (tx) => platformReleases(tx, opts.releases, opts.environment))));

  // REL-06: the agency's project lead gets the notes before the release. At most 5 an hour for one agency.
  r.post("/releases/:version/send", async (c) => {
    if (!admin(c)) return fail(c, 403, "FORBIDDEN", "Only a platform admin can send release notes");
    const release = opts.releases.released.find((x) => x.version === c.req.param("version"));
    if (!release) return fail(c, 404, "NOT_FOUND", "Not found");
    const raw = (await c.req.json().catch(() => ({}))) as { tenantId?: unknown; email?: unknown };
    const tenantId = text(raw.tenantId);
    if (!UUID.test(tenantId)) throw new Invalid("Choose the agency the notes go to");
    const to = text(raw.email).toLowerCase();
    if (!EMAIL.test(to) || to.length > 254) throw new Invalid("Type their email address, like name@agency.org");
    const found = await asOperator(c, async (tx) => {
      const [agency] = await tx.select({ name: tenants.name, language: tenants.defaultLanguage }).from(tenants).where(and(eq(tenants.id, tenantId), ne(tenants.status, "closed")));
      const [sent] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from platform.release_note_sends where tenant_id = ${tenantId}::uuid and sent_at > now() - interval '1 hour'`);
      return { agency, sent: sent!.n };
    });
    if (!found.agency) throw new Invalid("Choose the agency the notes go to");
    if (found.sent >= 5) return fail(c, 429, "TOO_MANY", "This agency was sent notes 5 times in the last hour. Try again later");
    const notes = release.notes.flatMap((n) => (n.kind !== "internal" && n.es && Object.keys(n.apps).some((a) => a !== "console") ? [{ en: n.en, es: n.es }] : []));
    if (!notes.length) throw new Invalid("Nothing in this release is for an agency");
    const gone = await sendMail(opts.email, releaseNotes, { agency: found.agency.name, version: release.version, notes }, { to, brand: TENDLINE_BRAND, language: mailLanguage(found.agency.language) });
    if (!gone) return fail(c, 503, "NOT_SENT", "The email was not sent. Try again in a minute");
    await asOperator(c, async (tx) => {
      await tx.execute(sql`insert into platform.release_note_sends (version, tenant_id, email, sent_by) values (${release.version}, ${tenantId}::uuid, ${to}, ${c.var.operator.id}::uuid)`);
      await logEvent(tx, c, "release_notes_sent", tenantId, { version: release.version, email: to });
    });
    return c.body(null, 204);
  });

  r.get("/usage", async (c) => c.json(await usagePage(c)));

  // TEN-06, TEN-11: the month's usage as a spreadsheet, for invoices. Counts only, as on
  // the page. Platform admins only, and each download is in the operator audit log.
  r.get("/usage/export", async (c) => {
    if (!admin(c)) return fail(c, 403, "FORBIDDEN", "Only a platform admin can download usage");
    const page = await usagePage(c);
    await asOperator(c, (tx) => logEvent(tx, c, "usage_downloaded", null, { month: page.month }));
    return new Response(usageCsv(page), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="usage-${page.month}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  });

  // TEN-11: is the platform working? The database answers (this reply), the worker's
  // last pass, and the last backup restore test. Nothing about any agency.
  r.get("/health", async (c) => {
    const body = await asOperator(c, async (tx): Promise<PlatformHealth> => {
      const [run] = await tx.execute<{ finished_at: string; late: boolean }>(sql`
        select finished_at, finished_at < now() - make_interval(mins => ${WORKER_LATE_MINUTES}::int) as late
        from platform.job_runs where job = 'worker'`);
      const [test] = await tx.execute<{ tested_on: string; passed: boolean; note: string; by: string; old: boolean }>(sql`
        select t.tested_on::text, t.passed, t.note, o.name as by, t.tested_on < current_date - ${RESTORE_TEST_EVERY_DAYS}::int as old
        from platform.restore_tests t join platform.operators o on o.id = t.recorded_by
        order by t.tested_on desc, t.recorded_at desc limit 1`);
      return {
        workerFinishedAt: run ? new Date(run.finished_at).toISOString() : null,
        workerLate: !run || run.late,
        lastRestoreTest: test ? { testedOn: test.tested_on, passed: test.passed, note: test.note, by: test.by } : null,
        restoreTestDue: !test || !test.passed || test.old,
      };
    });
    return c.json(body);
  });

  // TEN-11: log a backup restore test (Operations: each quarter, logged).
  r.post("/restore-tests", async (c) => {
    const raw = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const testedOn = text(raw.testedOn);
    const note = text(raw.note);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(testedOn) || Number.isNaN(Date.parse(`${testedOn}T00:00:00Z`))) throw new Invalid("Give the day the test ran");
    if (typeof raw.passed !== "boolean") throw new Invalid("Say whether the restore worked");
    if (note.length < 10) throw new Invalid("Say what was restored, where, and what was checked, in at least 10 characters");
    if (note.length > 1000) throw new Invalid("Keep the note under 1,000 characters");
    await asOperator(c, async (tx) => {
      const [day] = await tx.execute<{ future: boolean; old: boolean }>(sql`
        select ${testedOn}::date > current_date as future, ${testedOn}::date < current_date - ${RESTORE_TEST_BACKDATE_DAYS}::int as old`);
      if (day!.future) throw new Invalid("The test day can't be in the future");
      if (day!.old) throw new Invalid(`Log a test within ${RESTORE_TEST_BACKDATE_DAYS} days of running it`);
      await tx.execute(sql`insert into platform.restore_tests (tested_on, passed, note, recorded_by) values (${testedOn}::date, ${raw.passed as boolean}, ${note}, ${c.var.operator.id})`);
      await logEvent(tx, c, "restore_test_logged", null, { testedOn, passed: raw.passed as boolean });
    });
    return c.json({ ok: true }, 201);
  });

  r.get("/break-glass", async (c) => {
    const since = new Date(Date.now() - 30 * DAY_MS);
    const body = await asOperator(c, async (tx) => {
      const list = await tx.select().from(tenants).where(sql`${tenants.status} in ('onboarding', 'active')`).orderBy(tenants.name);
      // Every request still waiting for a second operator, of any kind, so the second operator finds it here.
      const all = await listRequests(tx, sql`r.decision is null or (r.kind = 'break_glass' and (r.ends_at > now() or r.requested_at > ${since.toISOString()}::timestamptz))`);
      const open = all.filter((x) => x.state === "waiting" || x.state === "running");
      const recent = all.filter((x) => x.kind === "break_glass" && x.state !== "waiting" && x.state !== "running");
      // TEN-10: who can say yes to this operator: every other active platform admin.
      const approvers = await tx
        .select({ id: operators.id, name: operators.name })
        .from(operators)
        .where(and(eq(operators.active, true), sql`${"platform_admin"} = any(${operators.roles})`, ne(operators.id, c.var.operator.id)))
        .orderBy(operators.name);
      return { tenants: list.map(tenantRef), approvers, open, recent } satisfies BreakGlassPage;
    });
    return c.json(body);
  });

  // TEN-06, TEN-10: ask for something a second operator must approve.
  r.post("/requests", async (c) => {
    const raw = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const kind = raw.kind as OperatorRequestKind;
    const tenantId = text(raw.tenantId);
    const reason = text(raw.reason);
    const ticket = text(raw.ticket) || null;
    if (!(OPERATOR_REQUEST_KINDS as readonly string[]).includes(kind)) throw new Invalid("Choose what to ask for");
    if (kind !== "break_glass" && !admin(c)) return fail(c, 403, "FORBIDDEN", "Only a platform admin can ask to suspend or resume an agency");
    if (!UUID.test(tenantId)) throw new Invalid("Choose the agency");
    if (reason.length < OPERATOR_REASON_MIN) throw new Invalid(`Say why in at least ${OPERATOR_REASON_MIN} characters. The agency's Owner reads it`);
    let access: "read" | "write" | null = null;
    let hours: number | null = null;
    if (kind === "break_glass") {
      access = raw.access === "write" ? "write" : raw.access === "read" ? "read" : null;
      hours = typeof raw.hours === "number" && (BREAK_GLASS_HOURS as readonly number[]).includes(raw.hours) ? raw.hours : null;
      if (!access || !(BREAK_GLASS_ACCESS as readonly string[]).includes(access)) throw new Invalid("Choose read only, or read and write");
      if (!hours) throw new Invalid(`Choose how long: ${BREAK_GLASS_HOURS.join(", ")} hours`);
    }
    const detail = await detailOf(c, tenantId);
    if (!detail) throw new Invalid("Choose the agency");
    if (kind === "suspend" && detail.status === "suspended") throw new Invalid("The agency is already suspended");
    if (kind === "resume" && detail.status !== "suspended") throw new Invalid("Only a suspended agency can be resumed");
    if (kind === "break_glass" && !["onboarding", "active"].includes(detail.status)) throw new Invalid("A suspended or closed agency gets no support access");
    try {
      await asOperator(c, async (tx) => {
        // An expired request no longer holds the agency's one waiting place.
        await expireWaiting(tx);
        const [made] = await tx.insert(operatorRequests).values({ tenantId, kind, reason, ticket, access, hours, requestedBy: c.var.operator.id }).returning({ id: operatorRequests.id });
        // The reason and ticket stay on the request: they are the operator's own words.
        await logEvent(tx, c, "request_made", tenantId, requestDetail({ id: made!.id, kind, access, hours }));
      });
    } catch (e) {
      if (pgCode(e) === "23505") throw new Invalid("A request like this already waits for this agency");
      throw e;
    }
    return c.json({ ok: true }, 201);
  });

  const requestRow = (c: Context<PlatformEnv>, id: string) =>
    asOperator(c, async (tx) => {
      await expireWaiting(tx);
      return (await tx.select().from(operatorRequests).where(eq(operatorRequests.id, id)))[0] ?? null;
    });

  /** Why a request can no longer be answered or withdrawn. */
  const answered = (decision: string) =>
    decision === "expired"
      ? `This request ran out: nobody answered it within ${OPERATOR_REQUEST_WAIT_HOURS} hours. Ask again if it is still needed`
      : decision === "withdrawn"
        ? "The operator who asked withdrew this request"
        : "This request is already decided";

  /**
   * Emails every active Owner of the agency that support can see its data
   * (PLAT-10). Says who, why and until when, in the agency's clock. Names no client.
   */
  const tellOwners = async (tenantId: string, agency: { name: string; host: string | null }, data: SupportAccessData) => {
    // Each Owner's own app language when they chose one; the agency's default otherwise.
    const owners = await withTenant(db, { tenantId }, (tx) =>
      tx.execute<{ email: string; language: string | null }>(
        sql`select s.email, p.language from app.staff s left join app.user_preferences p on p.staff_id = s.id where s.active and 'owner' = any(s.roles)`,
      ),
    );
    const branding = agency.host ? await getMailBranding(db, agency.host) : null;
    // Only the agency's name and language are read from it: Tendline sends this in its own look.
    const brand = mailBrand(
      branding ?? { displayName: agency.name, shortName: null, theme: {}, defaultLanguage: "en", crisisLineNumber: null, supportPhone: null, supportEmail: null, mainPhone: null, mailingAddress: null },
    );
    for (const o of owners) await sendMail(opts.email, supportAccess, data, { to: o.email, brand, language: mailLanguage(o.language) });
  };

  const breakGlassAudit = (tenantId: string, operatorId: string, detail: Record<string, unknown>) =>
    withTenant(db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.audit_events (actor_id, actor_type, action, entity, detail)
        values (${operatorId}, 'platform', 'break_glass', 'support_access', ${JSON.stringify(detail)}::jsonb)`),
    );

  r.post("/requests/:id/approve", async (c) => {
    if (!admin(c)) return fail(c, 403, "FORBIDDEN", "Only a platform admin can approve");
    const id = c.req.param("id");
    const req = UUID.test(id) ? await requestRow(c, id) : null;
    if (!req) return fail(c, 404, "NOT_FOUND", "Not found");
    if (req.decision) throw new Invalid(answered(req.decision));
    if (req.requestedBy === c.var.operator.id) return fail(c, 403, "FORBIDDEN", "A second operator must approve your own request");
    const now = new Date();
    const endsAt = req.kind === "break_glass" ? new Date(now.getTime() + req.hours! * 3_600_000) : null;
    const [requester] = await asOperator(c, (tx) => tx.select({ name: operators.name }).from(operators).where(eq(operators.id, req.requestedBy)));
    const detail = await detailOf(c, req.tenantId);
    await asOperator(c, async (tx) => {
      await tx.update(operatorRequests).set({ decision: "approved", decidedBy: c.var.operator.id, decidedAt: now, endsAt }).where(eq(operatorRequests.id, id));
      if (req.kind === "suspend") await tx.update(tenants).set({ status: "suspended" }).where(eq(tenants.id, req.tenantId));
      if (req.kind === "resume") await tx.update(tenants).set({ status: "active" }).where(eq(tenants.id, req.tenantId));
      await logEvent(tx, c, "request_approved", req.tenantId, requestDetail(req));
    });
    // TEN-06: suspending signs everyone out; the API and the edge refuse the agency's addresses from now on.
    if (req.kind === "suspend") await db.execute(sql`delete from auth.session where active_organization_id = ${req.tenantId}`);
    if (req.kind === "break_glass" && detail) {
      await breakGlassAudit(req.tenantId, req.requestedBy, {
        event: "started", operator: requester?.name, approvedBy: c.var.operator.name, reason: req.reason, ticket: req.ticket, access: req.access, until: endsAt!.toISOString(),
      });
      await tellOwners(req.tenantId, { name: detail.name, host: detail.host }, {
        operator: requester?.name ?? "A Tendline operator",
        approvedBy: c.var.operator.name,
        write: req.access === "write",
        reason: req.reason,
        ticket: req.ticket,
        until: endsAt!,
        zone: detail.timeZone,
        auditLog: detail.host ? `${(opts.staffOrigin ?? "https://{host}").replace("{host}", detail.host)}/settings/audit-log` : null,
      });
    }
    return c.json({ ok: true });
  });

  r.post("/requests/:id/decline", async (c) => {
    if (!admin(c)) return fail(c, 403, "FORBIDDEN", "Only a platform admin can decline");
    const id = c.req.param("id");
    const req = UUID.test(id) ? await requestRow(c, id) : null;
    if (!req) return fail(c, 404, "NOT_FOUND", "Not found");
    if (req.decision) throw new Invalid(answered(req.decision));
    if (req.requestedBy === c.var.operator.id) return fail(c, 403, "FORBIDDEN", "Withdraw your own request instead, or ask a second operator to decide");
    await asOperator(c, async (tx) => {
      await tx.update(operatorRequests).set({ decision: "declined", decidedBy: c.var.operator.id, decidedAt: new Date() }).where(eq(operatorRequests.id, id));
      await logEvent(tx, c, "request_declined", req.tenantId, requestDetail(req));
    });
    return c.json({ ok: true });
  });

  // TEN-06, TEN-10: the operator who asked takes back a request nobody has answered yet. Nobody else can.
  r.post("/requests/:id/withdraw", async (c) => {
    const id = c.req.param("id");
    const req = UUID.test(id) ? await requestRow(c, id) : null;
    if (!req) return fail(c, 404, "NOT_FOUND", "Not found");
    if (req.requestedBy !== c.var.operator.id) return fail(c, 403, "FORBIDDEN", "Only the operator who asked can withdraw a request");
    if (req.decision) throw new Invalid(answered(req.decision));
    const done = await asOperator(c, async (tx) => {
      // Only while it still waits: a second operator may have answered a moment ago.
      const rows = await tx
        .update(operatorRequests)
        .set({ decision: "withdrawn", decidedAt: new Date() })
        .where(and(eq(operatorRequests.id, id), isNull(operatorRequests.decision)))
        .returning({ id: operatorRequests.id });
      if (rows.length) await logEvent(tx, c, "request_withdrawn", req.tenantId, requestDetail(req));
      return rows.length > 0;
    });
    if (!done) throw new Invalid("A second operator answered this request a moment ago. Reload the page");
    return c.json({ ok: true });
  });

  // TEN-10: the operator who holds running support access opens the agency's staff app. The link works once, for a minute.
  r.post("/requests/:id/open", async (c) => {
    const id = c.req.param("id");
    const req = UUID.test(id) ? await requestRow(c, id) : null;
    if (!req) return fail(c, 404, "NOT_FOUND", "Not found");
    if (req.kind !== "break_glass" || requestState(req, new Date()) !== "running") throw new Invalid("Only running support access opens the agency");
    if (req.requestedBy !== c.var.operator.id) return fail(c, 403, "FORBIDDEN", "Only the operator who asked for this access can use it");
    const [main] = await asOperator(c, (tx) =>
      tx
        .select({ host: tenantDomains.host })
        .from(tenantDomains)
        .where(and(eq(tenantDomains.tenantId, req.tenantId), eq(tenantDomains.kind, "app")))
        .orderBy(desc(tenantDomains.isPrimary), tenantDomains.host)
        .limit(1),
    );
    if (!main) throw new Invalid("The agency has no staff app address yet");
    const ticket = newToken();
    await asOperator(c, async (tx) => {
      await tx.execute(sql`insert into platform.support_tickets (request_id, token_hash, expires_at)
        values (${id}, ${tokenHash(ticket)}, ${new Date(Date.now() + TICKET_MS).toISOString()}::timestamptz)`);
      await logEvent(tx, c, "support_opened", req.tenantId, requestDetail(req));
    });
    // The ticket rides in the fragment, which the browser never sends to a server or keeps in a log.
    const origin = (opts.staffOrigin ?? "https://{host}").replace("{host}", main.host);
    return c.json({ url: `${origin}/support#${ticket}` } satisfies SupportLink);
  });

  // TEN-10: support access ends early when the work is done.
  r.post("/requests/:id/end", async (c) => {
    const id = c.req.param("id");
    const req = UUID.test(id) ? await requestRow(c, id) : null;
    if (!req) return fail(c, 404, "NOT_FOUND", "Not found");
    if (req.kind !== "break_glass" || requestState(req, new Date()) !== "running") throw new Invalid("Only running support access can be ended");
    if (req.requestedBy !== c.var.operator.id && !admin(c)) return fail(c, 403, "FORBIDDEN", "Only the operator who has it, or a platform admin, can end it");
    await asOperator(c, async (tx) => {
      await tx.update(operatorRequests).set({ endedAt: new Date() }).where(eq(operatorRequests.id, id));
      await logEvent(tx, c, "access_ended", req.tenantId, requestDetail(req));
    });
    await breakGlassAudit(req.tenantId, req.requestedBy, { event: "ended", endedBy: c.var.operator.name });
    return c.json({ ok: true });
  });

  // TEN-06: the operator audit log. Every operator reads it, support too; nobody changes it.
  r.get("/audit", async (c) => {
    const asked = c.req.query("tenant") ?? "";
    const tenantId = UUID.test(asked) ? asked : null;
    const kind = c.req.query("action") ?? "";
    const action = (OPERATOR_EVENT_ACTIONS as readonly string[]).includes(kind) ? (kind as OperatorEventAction) : null;
    const who = c.req.query("operator") ?? "";
    const operatorId = UUID.test(who) ? who : null;
    // C10: the filters combine; each one left out matches every row.
    const filters = [
      tenantId ? sql`e.tenant_id = ${tenantId}` : null,
      action ? sql`e.action = ${action}` : null,
      operatorId ? sql`e.operator_id = ${operatorId}` : null,
    ].filter((x) => x !== null);
    const where = filters.length ? sql`where ${sql.join(filters, sql` and `)}` : sql``;
    const page = listPage(c.req.query("page"));
    const size = listSize(c.req.query("size"));
    const sort = listSort(c.req.query("sort"), OPERATOR_EVENT_SORTS, OPERATOR_EVENT_SORT_START);
    const by = { when: sql`e.at`, operator: sql`o.name`, action: sql`e.action`, tenant: sql`t.name` }[sort.key];
    const body = await asOperator(c, async (tx): Promise<OperatorEventPage> => {
      const rows = await tx.execute<{
        id: string; at: string; operator_id: string; operator_name: string; action: OperatorEventAction;
        tenant_id: string | null; slug: string | null; tenant_name: string | null; detail: OperatorEventDetail;
      }>(sql`
        select e.id, e.at, e.operator_id, o.name as operator_name, e.action, e.tenant_id, t.slug, t.name as tenant_name, e.detail
        from platform.operator_events e
        join platform.operators o on o.id = e.operator_id
        left join platform.tenants t on t.id = e.tenant_id
        ${where}
        order by ${by} ${sort.down ? sql`desc` : sql`asc`} nulls last, e.at desc, e.id desc
        limit ${size} offset ${(page - 1) * size}`);
      const [count] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from platform.operator_events e ${where}`);
      const list = await tx.select({ id: tenants.id, slug: tenants.slug, name: tenants.name }).from(tenants).orderBy(tenants.name);
      const operators = await tx.execute<{ id: string; name: string }>(sql`
        select o.id, o.name from platform.operators o
        where exists (select 1 from platform.operator_events e where e.operator_id = o.id)
        order by o.name, o.id`);
      const items: OperatorEvent[] = rows.map((x) => ({
        id: x.id,
        at: iso(x.at)!,
        operator: { id: x.operator_id, name: x.operator_name },
        action: x.action,
        tenant: x.tenant_id ? { id: x.tenant_id, slug: x.slug!, name: x.tenant_name! } : null,
        detail: x.detail,
      }));
      return {
        items, page, pageSize: size, total: count!.n, tenantId, action, operatorId,
        tenants: list, operators: operators.map((o) => ({ id: o.id, name: o.name })),
      };
    });
    return c.json(body);
  });

  return r;
}

/** What the audit log keeps about a two-person request: its kind and, for support access, how much and how long. */
function requestDetail(req: { id: string; kind: OperatorRequestKind; access: "read" | "write" | null; hours: number | null }): OperatorEventDetail {
  return { requestId: req.id, requestKind: req.kind, ...(req.access ? { access: req.access } : {}), ...(req.hours ? { hours: req.hours } : {}) };
}
