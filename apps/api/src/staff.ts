// Staff records and credentials (STAFF-01, STAFF-02, STAFF-03).
import { Hono, type Context } from "hono";
import { addMember, removeMember, type Auth } from "@tendline/auth";
import { and, asc, desc, eq, ilike, inArray, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { timeToApprove } from "./time-entries.ts";
import { timeOffToApprove } from "./time-off.ts";
import { authorizationsToRenew } from "./authorizations.ts";
import { billingHolds } from "./billing.ts";
import { auditEvents, clients, courseEnrollments, ownersStaying, releaseLeaver, courses, credentials, credentialTypes, hourTargets, notifications, onCallShifts, referrals, staff, visits,
  websiteMessages, withTenant, type Db, type Tx } from "@tendline/db";
import {
  BOOKABLE_ROLES,
  STAFF_LIST_STATUSES,
  STAFF_ROLES,
  type Credential,
  type CredentialState,
  type CredentialSummary,
  type CredentialType,
  type NavCounts,
  type StaffCounts,
  type StaffDetail,
  type StaffList,
  type StaffSummary,
  type SignInState,
  listSize,
  listSort,
  pageRows,
  sortRows,
  STAFF_SORT_START,
  STAFF_SORTS,
} from "@tendline/contracts";
import { can } from "./access.ts";
import { local, split } from "./time.ts";
import { audit, changedFields } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { newsWaiting } from "./content.ts";
import { myTaskCounts } from "./tasks.ts";
import { incidentCounts, reviewsAll } from "./incidents.ts";
import { unreadMessages } from "./messages.ts";
import { appOf, whatsNewWaiting } from "./whats-new.ts";
import type { Releases } from "@tendline/releases";
import { hoursThisMonth } from "./reports.ts";
import { photosOf } from "./photos.ts";
import { giveChecklist, takeBackOffboarding } from "./checklists.ts";
import { cell } from "./visits.ts";
import { Invalid, NeedsOk, parseCredential, parseHourTarget, parseStaff } from "./parse.ts";

/** How many months ahead a new hour target can start. */
const TARGET_MONTHS_AHEAD = 12;
const OWNERS_ONLY = "Only an Owner can give or take away the Owner role, or deactivate an Owner";
const delivers = (roles: readonly string[]) => roles.some((r) => (BOOKABLE_ROLES as readonly string[]).includes(r));
const NOT_FOUND = "No staff member with that ID";

type StaffRow = typeof staff.$inferSelect;
type TypeRow = typeof credentialTypes.$inferSelect;
type CredRow = typeof credentials.$inferSelect;

/** The agency's today and the day 30 days on (D-26): a credential expires on the agency's calendar. */
async function days(tx: Tx) {
  const [d] = await tx.execute<{ today: string; soon: string }>(sql`select current_date::text as today, (current_date + 30)::text as soon`);
  return d!;
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

function rowState(c: CredRow, day: { today: string; soon: string }): Exclude<CredentialState, "missing"> {
  if (!c.expiresOn) return "current";
  if (c.expiresOn < day.today) return "expired";
  return c.expiresOn <= day.soon ? "expiring" : "current";
}

const typeOut = (t: TypeRow): CredentialType => ({ id: t.id, name: t.name, requiredFor: t.requiredFor, expires: t.expires });

function credentialOut(c: CredRow, t: TypeRow, day: { today: string; soon: string }, latest: boolean): Credential {
  return {
    id: c.id,
    type: { id: t.id, name: t.name, expires: t.expires },
    number: c.number,
    issuedOn: c.issuedOn,
    expiresOn: c.expiresOn,
    state: rowState(c, day),
    daysLeft: c.expiresOn ? daysBetween(day.today, c.expiresOn) : null,
    latest,
  };
}

/** The newest credential per type: the one with the latest expiry, then the latest added. */
function latestByType(rows: CredRow[]): Map<string, CredRow> {
  const out = new Map<string, CredRow>();
  for (const c of rows) {
    const had = out.get(c.credentialTypeId);
    const newer =
      !had ||
      (c.expiresOn ?? "9999") > (had.expiresOn ?? "9999") ||
      ((c.expiresOn ?? "9999") === (had.expiresOn ?? "9999") && c.createdAt > had.createdAt);
    if (newer) out.set(c.credentialTypeId, c);
  }
  return out;
}

/** Where each credential this person's roles require stands today. */
function required(person: StaffRow, types: TypeRow[], rows: CredRow[], day: { today: string; soon: string }) {
  const latest = latestByType(rows);
  return types
    .filter((t) => t.active && t.requiredFor.some((r) => person.roles.includes(r)))
    .map((t) => {
      const c = latest.get(t.id);
      return {
        type: t,
        state: c ? rowState(c, day) : ("missing" as const),
        credential: c ?? null,
      };
    });
}

const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/**
 * STAFF-04: the required credentials a person holds but that will have expired by `on` (the agency's
 * today when left out), as sentences for a warning. Null when every one is in order.
 */
export async function credentialWarning(tx: Tx, staffId: string, on?: string): Promise<string | null> {
  const [person] = await tx.select().from(staff).where(eq(staff.id, staffId));
  if (!person) return null;
  const [types, rows, day] = await Promise.all([
    tx.select().from(credentialTypes),
    tx.select().from(credentials).where(eq(credentials.staffId, staffId)),
    days(tx),
  ]);
  const when = on && on > day.today ? on : day.today;
  const lapsed = required(person, types, rows, { today: when, soon: when }).filter((r) => r.state === "expired");
  if (lapsed.length === 0) return null;
  const items = lapsed.map((r) => {
    const ends = r.credential!.expiresOn!;
    return ends < day.today ? `${r.type.name} expired on ${longDate(ends)}` : `${r.type.name} runs out on ${longDate(ends)}, before this visit`;
  });
  return `${person.name}'s ${new Intl.ListFormat("en-US", { type: "conjunction" }).format(items)}.`;
}

/** STAFF-04: until acknowledged, refuse with NeedsOk to give a client to someone whose required credential has expired. */
export async function guardAssignment(tx: Tx, staffId: string, acknowledge: boolean): Promise<void> {
  if (acknowledge) return;
  const words = await credentialWarning(tx, staffId);
  if (words) throw new NeedsOk(words);
}

const RANK: Record<CredentialState, number> = { expired: 0, missing: 1, expiring: 2, current: 3 };

function summarize(person: StaffRow, types: TypeRow[], rows: CredRow[], day: { today: string; soon: string }): CredentialSummary {
  const req = required(person, types, rows, day).sort(
    (a, b) => RANK[a.state] - RANK[b.state] || (a.credential?.expiresOn ?? "").localeCompare(b.credential?.expiresOn ?? ""),
  );
  const worst = req[0];
  const problems = req.filter((r) => r.state !== "current").length;
  if (!worst || worst.state === "current") return { state: "current", typeName: null, days: null, problems: 0 };
  return {
    state: worst.state,
    typeName: worst.type.name,
    days: worst.credential?.expiresOn ? daysBetween(day.today, worst.credential.expiresOn) : null,
    problems,
  };
}

/** STAFF-03: required credentials of active staff that are not current, for the sidebar badge. */
// The sidebar badge counts people, so it matches the "Lapsed or missing" and "Expiring" pills on the Staff page.
export async function credentialProblems(tx: Tx): Promise<number> {
  const { people } = await requiredCredentials(tx);
  return people.filter((p) => p.required.some((r) => r.state !== "current")).length;
}

/** STAFF-02: every active person, by name, with each credential their roles require and where it stands today. */
export async function requiredCredentials(tx: Tx) {
  const day = await days(tx);
  const people = await tx.select().from(staff).where(eq(staff.active, true)).orderBy(asc(staff.name));
  const types = await tx.select().from(credentialTypes).orderBy(asc(credentialTypes.name));
  const creds = people.length ? await tx.select().from(credentials).where(inArray(credentials.staffId, people.map((p) => p.id))) : [];
  return {
    today: day.today,
    types,
    people: people.map((person) => ({ person, required: required(person, types, creds.filter((c) => c.staffId === person.id), day) })),
  };
}

/** STAFF-01: the ids of the clients one person works on: as their BCBA, or on the client's team today. */
export const workingOn = (person: SQL) => sql`
  select c.id from app.clients c where c.bcba_id = ${person}
  union
  select t.client_id from app.client_team t where t.staff_id = ${person} and t.ended_on is null`;

/** STAFF-01: how many clients (not discharged) each person works on, as BCBA or on the team. */
async function clientLoads(tx: Tx, ids: string[]): Promise<Map<string, number>> {
  const rows = await tx.execute<{ staff_id: string; n: number }>(sql`
    select w.staff_id, count(distinct w.client_id)::int as n
    from (
      select c.bcba_id as staff_id, c.id as client_id from app.clients c where c.bcba_id is not null
      union
      select t.staff_id, t.client_id from app.client_team t where t.ended_on is null
    ) w
    join app.clients c on c.id = w.client_id and c.status <> 'discharged'
    where w.staff_id in (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)})
    group by w.staff_id`);
  return new Map(rows.map((r) => [r.staff_id, r.n]));
}

/** PLAT-01: a staff member's sign-in, from their user row. */
function signInOf(userId: string | null, logins: { id: string; two_step: boolean; has_password: boolean }[]): { signIn: SignInState; twoStep: boolean } {
  const login = userId ? logins.find((l) => l.id === userId) : undefined;
  if (!login) return { signIn: "none", twoStep: false };
  return { signIn: login.has_password ? "ready" : "invited", twoStep: login.two_step };
}

/** PAY-01: a payroll ID names one person in the agency. */
async function payrollIdFree(tx: Tx, payrollId: string | null | undefined, self: string | null) {
  if (!payrollId) return;
  const [other] = await tx
    .select({ name: staff.name })
    .from(staff)
    .where(and(eq(staff.payrollId, payrollId), self ? ne(staff.id, self) : undefined));
  if (other) throw new Invalid(`${other.name} already has payroll ID ${payrollId}. Each person needs their own`);
}

/** STAFF-01: the staff list for a spreadsheet. month: the YYYY-MM the hours are for. */
export function staffCsv(items: StaffSummary[], month: string): string {
  const head = ["Name", "Title", "Roles", "Region", "Languages", "Email", "Phone", "Supervisor", "Caseload", `Hours ${month}`, `Target ${month}`, "Credentials", "Sign-in", "Last active (UTC)"];
  const lines = items.map((s) =>
    [
      s.name,
      s.title,
      s.roles.join(" "),
      s.region,
      s.languages.join(" "),
      s.email,
      s.phone,
      s.supervisor?.name ?? null,
      s.caseload,
      s.month?.hours ?? null,
      s.month?.target ?? null,
      s.credentials.state,
      s.signIn,
      s.lastActive ? s.lastActive.slice(0, 16).replace("T", " ") : null,
    ]
      .map(cell)
      .join(","),
  );
  // Excel reads a UTF-8 CSV correctly only with the byte order mark.
  return `\uFEFF${[head.join(","), ...lines].join("\r\n")}\r\n`;
}

export function staffRoutes(db: Db, releases: Releases, auth?: Auth) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const supervisors = alias(staff, "supervisor");

  async function summaries(tx: Tx, rows: { person: StaffRow; supervisorName: string | null }[], month?: Awaited<ReturnType<typeof hoursThisMonth>>): Promise<StaffSummary[]> {
    const ids = rows.map((x) => x.person.id);
    if (!ids.length) return [];
    const hours = month ?? (await hoursThisMonth(tx));
    // Hours show for those who deliver visits, and anyone with hours or a target this month.
    const delivers = (p: StaffRow) => p.roles.some((r) => (BOOKABLE_ROLES as readonly string[]).includes(r)) || hours.byPerson.has(p.id);
    const day = await days(tx);
    const types = await tx.select().from(credentialTypes);
    const creds = await tx.select().from(credentials).where(inArray(credentials.staffId, ids));
    // PLAT-01: who has been invited, who has set a password, and who has two-step sign-in on.
    const userIds = rows.map((x) => x.person.userId).filter((u): u is string => Boolean(u));
    // Sign-in lives in the shared database, wherever the agency's data is (TEN-09).
    const logins = userIds.length
      ? await db.execute<{ id: string; two_step: boolean; has_password: boolean }>(sql`
          select u.id, u.two_factor_enabled as two_step,
                 exists (select 1 from auth.account a where a.user_id = u.id and a.provider_id = 'credential' and a.password is not null) as has_password
          from auth."user" u where u.id in (${sql.join(userIds.map((u) => sql`${u}`), sql`, `)})`)
      : [];
    // PLAT-01: last active is the newer of their newest sign-in session and their newest audited action.
    const sessions = userIds.length
      ? await db.execute<{ id: string; at: Date | string }>(sql`
          select user_id as id, max(greatest(created_at, updated_at)) as at
          from auth.session where user_id in (${sql.join(userIds.map((u) => sql`${u}`), sql`, `)}) group by user_id`)
      : [];
    const acted = await tx
      .select({ id: auditEvents.actorId, at: sql<Date | string>`max(${auditEvents.at})` })
      .from(auditEvents)
      .where(and(eq(auditEvents.actorType, "staff"), inArray(auditEvents.actorId, ids)))
      .groupBy(auditEvents.actorId);
    const lastActive = (person: StaffRow): string | null => {
      const times = [
        sessions.find((x) => person.userId && x.id === person.userId)?.at,
        acted.find((x) => x.id === person.id)?.at,
      ]
        .filter((t): t is Date | string => t != null)
        .map((t) => new Date(t).getTime());
      return times.length ? new Date(Math.max(...times)).toISOString() : null;
    };
    // STAFF-01: the clients each person works on now: as their BCBA, or on their team (CLIENT-01).
    const loads = await clientLoads(tx, ids);
    // PLAT-12, D-131: each person's photo, and their supervisor's for the list's supervisor column.
    const supervisorIds = rows.flatMap((x) => (x.person.supervisorId && x.supervisorName ? [x.person.supervisorId] : []));
    const photos = await photosOf(tx, "staffId", [...new Set([...ids, ...supervisorIds])]);
    return rows.map(({ person, supervisorName }) => ({
      id: person.id,
      name: person.name,
      title: person.title,
      roles: person.roles,
      region: person.region,
      email: person.email,
      active: person.active,
      leavesOn: person.leavesOn,
      supervisor: person.supervisorId && supervisorName ? { id: person.supervisorId, name: supervisorName } : null,
      credentials: summarize(person, types, creds.filter((c) => c.staffId === person.id), day),
      caseload: loads.get(person.id) ?? 0,
      ...signInOf(person.userId, logins),
      month: delivers(person) ? (hours.byPerson.get(person.id) ?? { hours: 0, target: null }) : null,
      lastActive: lastActive(person),
      languages: person.languages,
      phone: person.phone,
      photoId: photos.get(person.id) ?? null,
      supervisorPhotoId: person.supervisorId && supervisorName ? (photos.get(person.supervisorId) ?? null) : null,
    }));
  }

  const staffQuery = (tx: Tx) =>
    tx
      .select({ person: staff, supervisorName: supervisors.name })
      .from(staff)
      .leftJoin(supervisors, eq(supervisors.id, staff.supervisorId));

  async function loadDetail(tx: Tx, id: string): Promise<StaffDetail | null> {
    const [row] = await staffQuery(tx).where(eq(staff.id, id));
    if (!row) return null;
    const [summary] = await summaries(tx, [row]);
    const day = await days(tx);
    const types = await tx.select().from(credentialTypes);
    const creds = await tx
      .select()
      .from(credentials)
      .where(eq(credentials.staffId, id))
      .orderBy(desc(credentials.expiresOn), desc(credentials.createdAt));
    const latest = latestByType(creds);
    const typeOf = (c: CredRow) => types.find((t) => t.id === c.credentialTypeId)!;
    // STAFF-01: the clients they work on, as BCBA or on the client's team; the same set the list counts.
    const caseload = await tx
      .select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName, status: clients.status })
      .from(clients)
      .where(and(sql`${clients.id} in (${workingOn(sql`${id}::uuid`)})`, ne(clients.status, "discharged")))
      .orderBy(asc(clients.lastName), asc(clients.firstName));
    const reports = await tx
      .select({ id: staff.id, name: staff.name, title: staff.title })
      .from(staff)
      .where(and(eq(staff.supervisorId, id), eq(staff.active, true)))
      .orderBy(asc(staff.name));
    // Flow 10: booked work that stays on their name if they are deactivated.
    const [booked] = await tx.execute<{ visits: number; shifts: number }>(sql`
      select (select count(*)::int from app.visits v where v.staff_id = ${id} and v.status = 'scheduled' and v.scheduled_start > now()) as visits,
             (select count(*)::int from app.on_call_shifts s where s.staff_id = ${id} and s.ends_at > now()) as shifts`);
    const targets = await tx
      .select({ startsOn: hourTargets.startsOn, hours: hourTargets.hours })
      .from(hourTargets)
      .where(eq(hourTargets.staffId, id))
      .orderBy(desc(hourTargets.startsOn));
    const p = row.person;
    return {
      ...summary!,
      phone: p.phone,
      payrollId: p.payrollId,
      commuteMiles: p.commuteMiles,
      languages: p.languages,
      startDate: p.startDate,
      required: required(p, types, creds, day).map((x) => ({
        type: typeOut(x.type),
        state: x.state,
        credential: x.credential ? credentialOut(x.credential, x.type, day, true) : null,
      })),
      history: creds.map((c) => credentialOut(c, typeOf(c), day, latest.get(c.credentialTypeId)?.id === c.id)),
      clients: caseload,
      reports,
      hourTargets: targets.map((t) => ({ startsOn: t.startsOn.slice(0, 7), hours: t.hours })),
      titleForm: p.titleForm,
      upcoming: { visits: booked?.visits ?? 0, onCallShifts: booked?.shifts ?? 0 },
    };
  }

  // ?status=active|inactive|all  ?q=name or email  ?role=  ?attention=expiring|lapsed  ?page=
  // Without page, every match comes back: pickers (BCBA, supervisor) use that.
  /** The people the list's filters match, before paging: GET /staff and its export. */
  async function matching(c: Context<Env>, tx: Tx) {
    const status = STAFF_LIST_STATUSES.find((s) => s === c.req.query("status")) ?? "active";
    const q = c.req.query("q")?.trim();
    const role = STAFF_ROLES.find((x) => x === c.req.query("role"));
    const attention = (["expiring", "lapsed"] as const).find((a) => a === c.req.query("attention")) ?? null;
    const shared = and(
      q ? or(ilike(staff.name, `%${q}%`), ilike(staff.email, `%${q}%`)) : undefined,
      role ? sql`${role} = any(${staff.roles})` : undefined,
    );
    const rows = await staffQuery(tx)
      .where(and(shared, status === "all" ? undefined : eq(staff.active, status === "active")))
      .orderBy(asc(staff.name));
    const grouped = await tx.select({ active: staff.active, n: sql<number>`count(*)::int` }).from(staff).where(shared).groupBy(staff.active);
    const hours = await hoursThisMonth(tx);
    const all = await summaries(tx, rows, hours);
    const isExpiring = (s: StaffSummary) => s.credentials.state === "expiring";
    const isLapsed = (s: StaffSummary) => s.credentials.state === "expired" || s.credentials.state === "missing";
    const found = attention === "expiring" ? all.filter(isExpiring) : attention === "lapsed" ? all.filter(isLapsed) : all;
    // D-159: the credential to act on first is on top, then the one that ends first.
    const urgent = { expired: 0, missing: 1, expiring: 2, current: 3 } satisfies Record<CredentialState, number>;
    const items = sortRows(found, listSort(c.req.query("sort"), STAFF_SORTS, STAFF_SORT_START), {
      name: (s) => s.name,
      role: (s) => STAFF_ROLES.findIndex((x) => s.roles.includes(x)),
      supervisor: (s) => s.supervisor?.name,
      caseload: (s) => s.caseload,
      hours: (s) => s.month?.hours,
      credentials: (s) => (s.active ? urgent[s.credentials.state] : null),
    });
    return { status, items, all, grouped, hours, isExpiring, isLapsed };
  }

  // STAFF-01: the list as a spreadsheet (CSV), with the same filters. Audited as an export.
  r.get("/staff/export", async (c) => {
    const out = await inTenant(c, async (tx) => {
      const { status, items, hours } = await matching(c, tx);
      await tx.insert(auditEvents).values(audit(c, "export", "staff", null, null, { list: status, count: items.length, format: "csv" }));
      return { csv: staffCsv(items, hours.month), status };
    });
    return new Response(out.csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="staff-${out.status}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  });

  r.get("/staff", async (c) => {
    const pageParam = c.req.query("page");
    const size = listSize(c.req.query("size"));

    const body = await inTenant(c, async (tx): Promise<StaffList> => {
      const { items, all, grouped, hours, isExpiring, isLapsed } = await matching(c, tx);
      const paged = pageParam ? pageRows(items, pageParam, size) : { items, page: 1, total: items.length };
      const counts: StaffCounts = { active: 0, inactive: 0, all: 0 };
      for (const g of grouped) {
        counts[g.active ? "active" : "inactive"] = g.n;
        counts.all += g.n;
      }
      return {
        items: paged.items,
        month: hours.month,
        counts,
        attention: { expiring: all.filter(isExpiring).length, lapsed: all.filter(isLapsed).length },
        total: items.length,
        page: paged.page,
        pageSize: pageParam ? size : Math.max(1, items.length),
      };
    });
    return c.json(body);
  });

  r.get("/staff/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const detail = await inTenant(c, async (tx) => {
      const d = await loadDetail(tx, id);
      if (d) await tx.insert(auditEvents).values(audit(c, "view", "staff", id, null));
      return d;
    });
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  r.post("/staff", async (c) => {
    const input = parseStaff(await c.req.json().catch(() => null), true);
    if (input.roles?.includes("owner") && !c.var.roles.includes("owner")) throw new Invalid(OWNERS_ONLY);
    const created = await inTenant(c, async (tx) => {
      await payrollIdFree(tx, input.payrollId, null);
      const [row] = await tx
        .insert(staff)
        .values({ ...input, name: input.name!, email: input.email!, roles: input.roles!, title: input.title!, createdBy: c.var.userId })
        .returning({ id: staff.id });
      await tx.insert(auditEvents).values(audit(c, "create", "staff", row!.id, null));
      // STAFF-06: a new staff member starts with the agency's onboarding steps.
      const steps = await giveChecklist(tx, row!.id, "onboarding", c.var.userId);
      if (steps) await tx.insert(auditEvents).values(audit(c, "create", "checklist", null, null, { staffId: row!.id, list: "onboarding", count: steps }));
      return loadDetail(tx, row!.id);
    });
    return c.json(created, 201);
  });

  // PLAT-01: let this person sign in. Emails them a link to set a password; sending it again sends a new link.
  r.post("/staff/:id/invite", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (!auth) throw new Invalid("Sign-in is not set up on this server");
    const [person] = await inTenant(c, (tx) => tx.select().from(staff).where(eq(staff.id, id)));
    if (!person) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (!person.active) throw new Invalid(`${person.name} is inactive. Make them active before inviting them`);
    const userId = await addMember(auth, db, { tenantId: c.var.tenantId, email: person.email, name: person.name, role: "staff" });
    const detail = await inTenant(c, async (tx) => {
      const [other] = await tx.select({ name: staff.name }).from(staff).where(and(eq(staff.userId, userId), ne(staff.id, id)));
      if (other) throw new Invalid(`${other.name} already signs in with ${person.email}. Each person needs their own email`);
      await tx.update(staff).set({ userId, updatedAt: new Date(), updatedBy: c.var.userId }).where(eq(staff.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "staff", id, null, { invited: true }));
      return loadDetail(tx, id);
    });
    await auth.api.requestPasswordReset({ body: { email: person.email }, headers: c.req.raw.headers, request: c.req.raw });
    return c.json(detail);
  });

  // Deactivating someone (flow 10) leaves their clients and reports unassigned until reassigned.
  r.patch("/staff/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseStaff(await c.req.json().catch(() => null), false);
    if (input.supervisorId === id) throw new Invalid("Someone can't be their own supervisor");
    const updated = await inTenant(c, async (tx) => {
      const [before] = await tx.select({ row: staff, owner: sql<boolean>`${staff.active} and 'owner' = any(${staff.roles})` }).from(staff).where(eq(staff.id, id));
      // PLAT-01: nobody grants themselves a role. The same dialog saves their job title, so roles sent back unchanged are fine.
      const sameRoles = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));
      if (input.roles && c.var.userId === id && !sameRoles(input.roles, before?.row.roles ?? [])) throw new Invalid("You can't change your own roles. Ask another Owner or Operations manager");
      // PLAT-01: Operations manages every role but Owner. Only an Owner adds, removes or deactivates an Owner.
      const wasOwner = before?.owner ?? false;
      const willBeOwner = input.roles ? input.roles.includes("owner") : wasOwner;
      if (!c.var.roles.includes("owner") && (wasOwner !== willBeOwner || (wasOwner && (input.active === false || input.leavesOn)))) throw new Invalid(OWNERS_ONLY);
      // D-59: a last day is for someone still working, from today on.
      if (input.leavesOn) {
        if (!before?.row.active) throw new Invalid(`${before?.row.name ?? "This person"} is already inactive`);
        const [t] = await tx.execute<{ today: string }>(sql`select app.viewer_today()::text as today`);
        if (input.leavesOn < t!.today) throw new Invalid("The last day can't be in the past. To switch them off now, leave it empty");
        if (wasOwner && willBeOwner && (await ownersStaying(tx, id)) === 0) throw new Invalid("The agency needs an Owner who stays. Give someone else the Owner role first");
      }
      await payrollIdFree(tx, input.payrollId, id);
      const [row] = await tx
        .update(staff)
        .set({ ...input, updatedAt: new Date(), updatedBy: c.var.userId })
        .where(eq(staff.id, id))
        .returning({ id: staff.id });
      if (!row) return null;
      // PLAT-01: the last active Owner can't lose the role, so someone can still manage users and roles.
      if (before?.owner) {
        const [owners] = await tx.select({ n: sql<number>`count(*)::int` }).from(staff).where(and(eq(staff.active, true), sql`'owner' = any(${staff.roles})`));
        if (owners!.n === 0) throw new Invalid("The agency needs at least one active Owner. Give someone else the Owner role first");
      }
      const detail: Record<string, unknown> = { fields: changedFields(before?.row ?? {}, input) };
      if (input.active === false) Object.assign(detail, await releaseLeaver(tx, id));
      await tx.insert(auditEvents).values(audit(c, "update", "staff", id, null, detail));
      // STAFF-06, D-59: a last day, or leaving now, starts offboarding. Taking the last day back takes the list back, unless a step was ticked.
      if (input.leavesOn || input.active === false) {
        const steps = await giveChecklist(tx, id, "offboarding", c.var.userId);
        if (steps) await tx.insert(auditEvents).values(audit(c, "create", "checklist", null, null, { staffId: id, list: "offboarding", count: steps }));
      } else if ((input.leavesOn === null && before?.row.leavesOn) || (input.active === true && before && !before.row.active)) {
        const gone = await takeBackOffboarding(tx, id);
        if (gone) await tx.insert(auditEvents).values(audit(c, "update", "checklist", null, null, { staffId: id, list: "offboarding", removed: gone }));
      }
      const [after] = await tx.select({ userId: staff.userId }).from(staff).where(eq(staff.id, id));
      return { detail: await loadDetail(tx, id), userId: after?.userId ?? null };
    });
    if (!updated) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    // PLAT-01: an inactive person can't sign in, and every session they hold here ends now.
    if (updated.userId && input.active === false) await removeMember(db, { tenantId: c.var.tenantId, userId: updated.userId });
    if (updated.userId && input.active === true && auth && updated.detail) {
      await addMember(auth, db, { tenantId: c.var.tenantId, email: updated.detail.email, name: updated.detail.name, role: "staff" });
    }
    return c.json(updated.detail);
  });

  // Sidebar badges (NAV-06): only the counts this person's roles may see. NAV-07: the end of their on-call shift, while it runs.
  r.get("/me/nav-counts", async (c) => {
    const roles = c.var.roles;
    const counts: NavCounts = await inTenant(c, async (tx) => {
      const out: NavCounts = {};
      if (can(roles, "approve_visits", "approve")) {
        // Their own visits wait for someone else (APPR-02).
        const [waiting] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(visits)
          .where(and(eq(visits.status, "submitted"), c.var.userId ? ne(visits.staffId, c.var.userId) : undefined));
        out.approvals = waiting!.n;
      }
      if (can(roles, "referrals", "write")) {
        // REF-04: new referrals with less than a day left on the clock, or overdue. D-117: and next steps whose day has come.
        const [due] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(referrals)
          .where(sql`(${referrals.status} = 'new' and ${referrals.respondBy} < now() + interval '24 hours') or ${referrals.nextOn} <= app.viewer_today()`);
        out.referrals = due!.n;
        // WEB-16: messages from the website no one has marked done.
        const [waiting] = await tx.select({ n: sql<number>`count(*)::int` }).from(websiteMessages).where(isNull(websiteMessages.doneAt));
        out.messages = waiting!.n;
      }
      // AUTH-08: Billing alone reads the list and asks for nothing, so it has no number.
      if (can(roles, "authorizations", "write") || roles.includes("bcba")) out.authorizations = await authorizationsToRenew(tx);
      if (can(roles, "billing_worksheets", "read")) out.billingHolds = await billingHolds(tx);
      // TIME-03: time outside visits waiting for this reader to approve.
      if (can(roles, "staff_time", "approve")) {
        out.timeToApprove = await timeToApprove(tx, roles, c.var.userId);
        out.timeOffToApprove = await timeOffToApprove(tx, roles, c.var.userId);
      }
      if (can(roles, "staff_records", "write")) out.expiringCredentials = await credentialProblems(tx);
      if (c.var.userId) {
        const [shift] = await tx
          .select({ ends: local(onCallShifts.endsAt) })
          .from(onCallShifts)
          .where(and(eq(onCallShifts.staffId, c.var.userId), sql`${onCallShifts.startsAt} <= now()`, sql`${onCallShifts.endsAt} > now()`))
          .orderBy(desc(onCallShifts.endsAt))
          .limit(1);
        const until = split(shift?.ends ?? null);
        if (until) out.onCallUntil = until;
        // LMS-02: the person's own courses; "My training" shows while they have one.
        const [mine] = await tx
          .select({ all: sql<number>`count(*)::int`, open: sql<number>`(count(*) filter (where ${courseEnrollments.completedAt} is null))::int` })
          .from(courseEnrollments)
          .innerJoin(courses, eq(courses.id, courseEnrollments.courseId))
          .where(and(eq(courseEnrollments.staffId, c.var.userId), isNull(courseEnrollments.endedAt), isNull(courses.archivedAt)));
        if (mine!.all) out.myTraining = mine!.open;
        // PLAT-04: every person has notices.
        const [unread] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(notifications)
          .where(and(eq(notifications.staffId, c.var.userId), isNull(notifications.readAt)));
        out.notices = unread!.n;
        // CONTENT-03: news and library items waiting for them.
        out.news = await newsWaiting(tx, c.var.userId, roles);
        // TASK-04: their own tasks overdue or due today.
        const todo = await myTaskCounts(tx, c.var.userId);
        out.tasks = todo.overdue + todo.dueToday;
        // QA-02: incidents waiting for their review, for those who review any.
        const inc = await incidentCounts(tx, c.var.userId, reviewsAll(roles));
        if (inc.reviews) out.incidents = inc.waiting;
        // MSG-03: messages from colleagues not read yet.
        out.staffMessages = await unreadMessages(tx, c.var.userId);
        // REL-18: changes in releases they have not read, in the app that asks.
        const news = c.var.support ? null : await whatsNewWaiting(tx, releases, c.var.userId, appOf(c) ?? "staff", roles);
        if (news) out.whatsNew = news;
      }
      return out;
    });
    return c.json(counts);
  });

  r.get("/credential-types", async (c) => {
    const rows = await inTenant(c, (tx) =>
      tx.select().from(credentialTypes).where(eq(credentialTypes.active, true)).orderBy(asc(credentialTypes.name)),
    );
    return c.json({ items: rows.map(typeOut) });
  });

  // STAFF-02: add a credential, or renew one by adding the new card. The old row stays on file.
  r.post("/staff/:id/credentials", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseCredential(await c.req.json().catch(() => null));
    const detail = await inTenant(c, async (tx) => {
      const [person] = await tx.select({ id: staff.id }).from(staff).where(eq(staff.id, id));
      if (!person) return null;
      const [type] = await tx.select().from(credentialTypes).where(eq(credentialTypes.id, input.credentialTypeId));
      if (!type) throw new Invalid("Choose a credential this agency tracks");
      if (type.expires && !input.expiresOn) throw new Invalid(`Enter the expiry date for ${type.name}`);
      const [row] = await tx
        .insert(credentials)
        .values({ ...input, expiresOn: type.expires ? input.expiresOn : null, staffId: id, createdBy: c.var.userId })
        .returning({ id: credentials.id });
      await tx.insert(auditEvents).values(audit(c, "create", "credential", row!.id, null, { staffId: id, type: type.name }));
      return loadDetail(tx, id);
    });
    return detail ? c.json(detail, 201) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // DASH-04: set a monthly hour target from a month on. Setting one again for the same month replaces it.
  r.post("/staff/:id/hour-target", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseHourTarget(await c.req.json().catch(() => null));
    const detail = await inTenant(c, async (tx) => {
      const [person] = await tx.select().from(staff).where(eq(staff.id, id));
      if (!person) return null;
      if (!person.active) throw new Invalid(`${person.name} is inactive, so has no hour target`);
      if (!delivers(person.roles)) throw new Invalid(`${person.name} is not a consultant or BCBA, so has no hour target`);
      const { today } = await days(tx);
      const [last] = await tx.execute<{ m: string }>(sql`select to_char(current_date + make_interval(months => ${TARGET_MONTHS_AHEAD}), 'YYYY-MM') as m`);
      if (input.startsOn < today.slice(0, 7) || input.startsOn > last!.m) throw new Invalid("Choose this month or a later one, up to a year ahead");
      await tx
        .insert(hourTargets)
        .values({ staffId: id, startsOn: `${input.startsOn}-01`, hours: input.hours, createdBy: c.var.userId })
        .onConflictDoUpdate({
          target: [hourTargets.tenantId, hourTargets.staffId, hourTargets.startsOn],
          set: { hours: input.hours, createdAt: new Date(), createdBy: c.var.userId },
        });
      await tx.insert(auditEvents).values(audit(c, "update", "hour_target", id, null, { startsOn: input.startsOn, hours: input.hours }));
      return loadDetail(tx, id);
    });
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  return r;
}
