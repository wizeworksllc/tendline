// Settings: the agency's holidays and the rules for how they count (PLAT-07).
// A holiday today or earlier is history: the referral clock and past reports
// used it, so only later holidays can be added, moved or removed.
import { Hono, type Context } from "hono";
import { and, asc, eq, gt, gte, lt, sql } from "drizzle-orm";
import { agencySettings, auditEvents, authorizations, holidays, vendorServices, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { SUBMIT_OVERDUE_HOURS, type AgencyRules, type Holiday, type HolidayInput, type HolidaysPage } from "@tendline/contracts";
import { copyHolidays } from "@tendline/domain";
import { audit } from "./audit.ts";
import { type Env, fail, pgCode, UUID, zoneOf } from "./http.ts";
import { Invalid, parseHoliday, parseHolidayYear, parseRules } from "./parse.ts";

const NOT_FOUND = "No holiday with that ID";
const YEAR = /^\d{4}$/;
const TAKEN = "There is already a holiday on that date";
const PAST = "Only a holiday after today can be changed. Earlier ones are kept for the referral clock and reports";

/** The agency's today (D-26): holidays are days on the agency's calendar. */
async function localToday(tx: Tx): Promise<string> {
  const [t] = await tx.execute<{ today: string }>(sql`select current_date::text as today`);
  return t!.today;
}

/** The agency's rules, with the defaults when it has never changed one. */
export async function agencyRules(tx: Tx): Promise<AgencyRules> {
  const [row] = await tx.select().from(agencySettings);
  return {
    holidaysLowerTargets: row?.holidaysLowerTargets ?? true,
    holidayCrisisVisits: row?.holidayCrisisVisits ?? true,
    mileageStart: row?.mileageStart ?? "home",
    mileageDeductCommute: row?.mileageDeductCommute ?? true,
    mileageFlagPercent: row?.mileageFlagPercent ?? 10,
    checkInRadiusMeters: row?.checkInRadiusMeters ?? 150,
    gpsAccuracyMeters: row?.gpsAccuracyMeters ?? 100,
    scheduleWindowMinutes: row?.scheduleWindowMinutes ?? 60,
    clockSkewMinutes: row?.clockSkewMinutes ?? 5,
    autoApprove: row?.autoApprove ?? true,
    reviewFirstVisits: row?.reviewFirstVisits ?? 0,
    submitOverdueHours: row?.submitOverdueHours ?? SUBMIT_OVERDUE_HOURS,
    mileageFacilitySessions: row?.mileageFacilitySessions ?? true,
    driveTimes: row?.driveTimes ?? true,
    payMiles: row?.payMiles ?? true,
    payrollLayout: row?.payrollLayout ?? "detail",
    payrollMileageCode: row?.payrollMileageCode ?? "MILEAGE",
    payrollExpenseCode: row?.payrollExpenseCode ?? "REIMB",
    contentBcbaPublish: row?.contentBcbaPublish ?? false,
    trainingBcbaBuild: row?.trainingBcbaBuild ?? false,
  };
}

/**
 * PLAT-07: why a visit may not be booked on a day, or null when it may. A
 * closed holiday allows nothing; a crisis-only one allows crisis visits while
 * the agency allows them on holidays. The words are the NEEDS_OK warning.
 * With no authorization (a facility session), it is never a crisis visit.
 */
export async function holidayRule(tx: Tx, day: string, authorizationId: string | null): Promise<string | null> {
  const [h] = await tx.select({ name: holidays.name, policy: holidays.policy }).from(holidays).where(eq(holidays.day, day));
  if (!h) return null;
  const rules = await agencyRules(tx);
  const crisisOnly = rules.holidayCrisisVisits && h.policy === "crisis_only";
  if (crisisOnly && authorizationId) {
    const [s] = await tx
      .select({ kind: vendorServices.kind })
      .from(authorizations)
      .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
      .where(eq(authorizations.id, authorizationId));
    if (s?.kind === "crisis") return null;
  }
  if (crisisOnly) return `${h.name} is a holiday. The agency books only crisis visits that day.`;
  return `${h.name} is a holiday. The agency is closed that day.`;
}

const inYear = (year: number) => and(gte(holidays.day, `${year}-01-01`), lt(holidays.day, `${year + 1}-01-01`));

async function loadYear(tx: Tx, year: number): Promise<HolidaysPage> {
  const today = await localToday(tx);
  const thisYear = Number(today.slice(0, 4));
  const rules = await agencyRules(tx);
  // PLAT-07: what the day's rule allows. Off for crisis visits: every holiday is closed.
  const allowsCrisis = rules.holidayCrisisVisits ? sql`${holidays.policy} = 'crisis_only'` : sql`false`;
  const [rows, last, years] = await Promise.all([
    tx
      .select({
        id: holidays.id,
        day: holidays.day,
        name: holidays.name,
        policy: holidays.policy,
        // The session runs in the agency's time zone, so ::date is its local day.
        visits: sql<number>`(select count(*)::int from ${visits} v
          where v.scheduled_start::date = ${holidays.day} and v.status <> 'cancelled')`,
        notAllowed: sql<number>`(select count(*)::int from ${visits} v
          join ${authorizations} a on a.id = v.authorization_id
          join ${vendorServices} s on s.id = a.vendor_service_id
          where v.scheduled_start::date = ${holidays.day} and v.status <> 'cancelled'
            and not (${allowsCrisis} and s.kind is not distinct from 'crisis'))`,
      })
      .from(holidays)
      .where(inYear(year))
      .orderBy(asc(holidays.day)),
    tx.select({ day: holidays.day, name: holidays.name }).from(holidays).where(inYear(year - 1)).orderBy(asc(holidays.day)),
    tx.execute<{ y: number }>(sql`select distinct extract(year from day)::int as y from ${holidays}`),
  ]);
  const all = new Set([...years.map((r) => r.y), thisYear, thisYear + 1]);
  return {
    year,
    years: [...all].filter((y) => y >= Math.min(...all)).sort((a, b) => a - b),
    today,
    holidays: rows satisfies Holiday[],
    copy: copyHolidays(last, year).map((h) => ({
      ...h,
      skip: rows.some((r) => r.day === h.day) ? ("taken" as const) : h.day <= today ? ("past" as const) : null,
    })),
    rules,
  };
}

/** The year to open: this year while a holiday is still to come in it, else next year. */
async function defaultYear(tx: Tx): Promise<number> {
  const today = await localToday(tx);
  const thisYear = Number(today.slice(0, 4));
  const [left] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(holidays)
    .where(and(gt(holidays.day, today), lt(holidays.day, `${thisYear + 1}-01-01`)));
  return left!.n > 0 ? thisYear : thisYear + 1;
}

const taken = (e: unknown) => {
  if (pgCode(e) === "23505") throw new Invalid(TAKEN);
  throw e;
};

export function holidayRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/holidays", async (c) => {
    const raw = c.req.query("year");
    return c.json(
      await inTenant(c, async (tx) => loadYear(tx, raw && YEAR.test(raw) ? Number(raw) : await defaultYear(tx))),
    );
  });

  r.post("/holidays", async (c) => {
    const input = parseHoliday(await c.req.json().catch(() => null), false) as HolidayInput;
    const page = await inTenant(c, async (tx) => {
      if (input.day <= (await localToday(tx))) throw new Invalid("Choose a date after today");
      const [row] = await tx.insert(holidays).values(input).returning().catch(taken);
      await tx.insert(auditEvents).values(audit(c, "create", "holiday", row!.id, null));
      return loadYear(tx, Number(input.day.slice(0, 4)));
    });
    return c.json(page, 201);
  });

  r.patch("/holidays/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const changes = parseHoliday(await c.req.json().catch(() => null), true);
    const page = await inTenant(c, async (tx) => {
      const today = await localToday(tx);
      const [current] = await tx.select().from(holidays).where(eq(holidays.id, id));
      if (!current) return null;
      if (current.day <= today) throw new Invalid(PAST);
      if (changes.day && changes.day <= today) throw new Invalid("Choose a date after today");
      await tx.update(holidays).set(changes).where(eq(holidays.id, id)).catch(taken);
      await tx.insert(auditEvents).values(audit(c, "update", "holiday", id, null, { fields: Object.keys(changes) }));
      return loadYear(tx, Number((changes.day ?? current.day).slice(0, 4)));
    });
    return page ? c.json(page) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  r.delete("/holidays/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const page = await inTenant(c, async (tx) => {
      const [current] = await tx.select().from(holidays).where(eq(holidays.id, id));
      if (!current) return null;
      if (current.day <= (await localToday(tx))) throw new Invalid(PAST);
      await tx.delete(holidays).where(eq(holidays.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "holiday", id, null, { removed: true }));
      return loadYear(tx, Number(current.day.slice(0, 4)));
    });
    return page ? c.json(page) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // The year before's holidays on their dates this year. Days already taken, and days not after today, are skipped.
  r.post("/holidays/copy", async (c) => {
    const year = parseHolidayYear(await c.req.json().catch(() => null));
    const page = await inTenant(c, async (tx) => {
      const { copy } = await loadYear(tx, year);
      if (!copy.length) throw new Invalid(`There are no ${year - 1} holidays to copy`);
      const add = copy.filter((h) => !h.skip);
      if (!add.length) throw new Invalid(`Every ${year - 1} holiday is already on the ${year} list or has passed`);
      await tx.insert(holidays).values(add.map(({ day, name }) => ({ day, name })));
      await tx.insert(auditEvents).values(audit(c, "create", "holiday", null, null, { copiedFrom: year - 1, added: add.length }));
      return loadYear(tx, year);
    });
    return c.json(page, 201);
  });

  r.patch("/rules", async (c) => {
    const changes = parseRules(await c.req.json().catch(() => null));
    const rules = await inTenant(c, async (tx) => {
      await tx
        .insert(agencySettings)
        .values({ ...changes, updatedBy: c.var.userId })
        .onConflictDoUpdate({ target: agencySettings.tenantId, set: { ...changes, updatedAt: new Date(), updatedBy: c.var.userId } });
      await tx.insert(auditEvents).values(audit(c, "update", "agency_settings", null, null, { fields: Object.keys(changes), ...changes }));
      return agencyRules(tx);
    });
    return c.json(rules);
  });

  return r;
}
