// CRISIS-06 (phone add-on, phone_integration): the crisis line through a phone
// provider. The provider calls these webhooks on the agency's own address, so
// the agency comes from the host, as on the public routes. There is no user:
// the adapter checks that each request really came from the provider.
//
// A new call rings whoever is on call now (CRISIS-01) and is kept in
// app.phone_calls until the consultant logs it (POST /crisis-calls with
// phoneCallId). The caller's number is client data: database only.
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, gt, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { agencySettings, auditEvents, onCallShifts, phoneCalls, resolveTenant, staff, stillWorking, tenantFlags, withTenant, type Db, type Tx } from "@tendline/db";
import type { TelephonyAdapter } from "@tendline/adapter-telephony";
import { tenantFlagOn, type PhoneCall, type PhoneCallList } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { local, split } from "./time.ts";

/** Calls older than this drop off the list to log; the call log takes calls up to 30 days old. */
const OPEN_DAYS = 30;

/** Whether this agency has the phone add-on and a provider. */
export async function lineFor(db: Db, tenantId: string, line: TelephonyAdapter | null): Promise<TelephonyAdapter | null> {
  if (!line) return null;
  return tenantFlagOn(await tenantFlags(db, tenantId), "phone_integration") ? line : null;
}

/** The provider's webhooks. Mounted before sign-in. */
export function telephonyWebhooks(db: Db, opts: { telephony: TelephonyAdapter | null; hostOf: (c: Context) => string }) {
  const r = new Hono<Env>();
  r.use("/*", async (c, next) => {
    const tenant = await resolveTenant(db, opts.hostOf(c));
    if (!tenant || tenant.tenantStatus !== "active" || !(await lineFor(db, tenant.tenantId, opts.telephony))) return fail(c, 404, "NOT_FOUND", "Not found");
    c.set("tenantId", tenant.tenantId);
    c.set("userId", null);
    c.set("replayAt", null);
    await next();
  });
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId }, fn);

  // A call came in: ring whoever is on call now, newest shift first, and keep the call to log.
  r.post("/inbound", async (c) => {
    const line = opts.telephony!;
    const call = await line.inbound(c.req.raw);
    if (!call) return fail(c, 401, "UNSIGNED", "Not a signed request from the phone provider");
    const out = await inTenant(c, async (tx) => {
      const people = await tx
        .select({ id: staff.id, phone: staff.phone })
        .from(onCallShifts)
        .innerJoin(staff, eq(staff.id, onCallShifts.staffId))
        .where(and(lte(onCallShifts.startsAt, sql`now()`), gt(onCallShifts.endsAt, sql`now()`), stillWorking, isNotNull(staff.phone)))
        .orderBy(desc(onCallShifts.startsAt));
      // The provider may ask twice about one call; it is kept once.
      const [kept] = await tx
        .insert(phoneCalls)
        .values({ providerCallId: call.callId, fromNumber: call.from, routedTo: people[0]?.id ?? null })
        .onConflictDoNothing()
        .returning({ id: phoneCalls.id });
      if (kept) await tx.insert(auditEvents).values(audit(c, "create", "phone_call", kept.id, null));
      const [settings] = await tx.select({ mainPhone: agencySettings.mainPhone }).from(agencySettings);
      return { numbers: people.map((p) => p.phone!), fallback: settings?.mainPhone ?? null };
    });
    return out.numbers.length ? line.ring(out.numbers) : line.nobody(out.fallback);
  });

  // The call was answered, ended or missed.
  r.post("/update", async (c) => {
    const change = await opts.telephony!.update(c.req.raw);
    if (!change) return fail(c, 401, "UNSIGNED", "Not a signed request from the phone provider");
    await inTenant(c, async (tx) => {
      const rows = await tx
        .update(phoneCalls)
        .set({ state: change.state, ...(change.seconds !== null ? { seconds: change.seconds } : {}) })
        .where(eq(phoneCalls.providerCallId, change.callId))
        .returning({ id: phoneCalls.id });
      for (const x of rows) await tx.insert(auditEvents).values(audit(c, "update", "phone_call", x.id, null, { status: change.state }));
    });
    return c.body(null, 204);
  });

  return r;
}

const callQuery = (tx: Tx) =>
  tx
    .select({ k: phoneCalls, at: local(phoneCalls.receivedAt), routedName: staff.name })
    .from(phoneCalls)
    .leftJoin(staff, eq(staff.id, phoneCalls.routedTo));

type Row = Awaited<ReturnType<ReturnType<typeof callQuery>["where"]>>[number];

const callOut = (r: Row): PhoneCall => ({
  id: r.k.id,
  receivedAt: split(r.at)!,
  from: r.k.fromNumber,
  state: r.k.state as PhoneCall["state"],
  seconds: r.k.seconds,
  routedTo: r.k.routedTo && r.routedName ? { id: r.k.routedTo, name: r.routedName } : null,
  logged: r.k.crisisCallId !== null,
});

/** CRISIS-06: the calls waiting to be logged, for the call log screen. Signed in. */
export function phoneCallRoutes(db: Db, telephony: TelephonyAdapter | null) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/phone-calls", async (c) => {
    if (!(await lineFor(db, c.var.tenantId, telephony))) return c.json({ on: false, items: [] } satisfies PhoneCallList);
    const body = await inTenant(c, async (tx): Promise<PhoneCallList> => {
      const rows = await callQuery(tx)
        .where(and(isNull(phoneCalls.crisisCallId), gt(phoneCalls.receivedAt, sql`now() - make_interval(days => ${OPEN_DAYS})`)))
        .orderBy(desc(phoneCalls.receivedAt), asc(phoneCalls.id))
        .limit(50);
      await tx.insert(auditEvents).values(audit(c, "view", "phone_call", null, null, { list: "open", count: rows.length }));
      return { on: true, items: rows.map(callOut) };
    });
    return c.json(body);
  });

  r.get("/phone-calls/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id) || !(await lineFor(db, c.var.tenantId, telephony))) return fail(c, 404, "NOT_FOUND", "No call with that ID");
    const body = await inTenant(c, async (tx) => {
      const [row] = await callQuery(tx).where(eq(phoneCalls.id, id));
      if (row) await tx.insert(auditEvents).values(audit(c, "view", "phone_call", id, null, {}));
      return row ? callOut(row) : null;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No call with that ID");
  });

  return r;
}
