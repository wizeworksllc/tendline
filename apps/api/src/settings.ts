// Regional Centers, their vendored services and rates (PLAT-07).
import { Hono, type Context } from "hono";
import { and, desc, eq, getTableColumns, inArray, sql } from "drizzle-orm";
import {
  auditEvents,
  clients,
  regionalCenters,
  vendorServiceRates,
  vendorServices,
  withTenant,
  type Db,
  type Tx,
} from "@tendline/db";
import type { ClientService, RegionalCenter, RegionalCenterDetail, RegionalCenterSummary, VendorRate, VendorService } from "@tendline/contracts";
import { centerBillingNow } from "./billing.ts";
import { type Env, fail, pgCode, UUID, zoneOf } from "./http.ts";
import { Invalid, parseCenter, parseRate, parseService } from "./parse.ts";

type Entity = "regional_center" | "vendor_service";

const audit = (c: Context<Env>, action: "create" | "update", entity: Entity, entityId: string, detail = {}) => ({
  actorType: c.var.userId ? ("staff" as const) : ("system" as const),
  actorId: c.var.userId,
  action,
  entity,
  entityId,
  detail,
});

const centerOut = (r: typeof regionalCenters.$inferSelect): RegionalCenter => ({
  id: r.id,
  name: r.name,
  shortName: r.shortName,
  counties: r.counties,
  invoiceMethod: r.invoiceMethod,
  worksheetGrouping: r.worksheetGrouping,
  unitRounding: r.unitRounding,
  layoutCheckedOn: r.layoutCheckedOn,
  vendorContactName: r.vendorContactName,
  vendorContactPhone: r.vendorContactPhone,
  sirPhone: r.sirPhone,
  sirFax: r.sirFax,
  sirFormUrl: r.sirFormUrl,
  ebillingNotes: r.ebillingNotes,
  active: r.active,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

const rateOut = (r: typeof vendorServiceRates.$inferSelect & { invoiced: boolean }): VendorRate => ({
  id: r.id,
  rateCents: r.rateCents,
  effectiveFrom: r.effectiveFrom,
  invoiced: r.invoiced,
});

/** Visits bill at the rate in effect on the visit date: the latest start date on or before it. */
function serviceOut(s: typeof vendorServices.$inferSelect, rates: VendorRate[], today: string): VendorService {
  const sorted = [...rates].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  const started = sorted.filter((r) => r.effectiveFrom <= today);
  const upcoming = sorted.filter((r) => r.effectiveFrom > today);
  return {
    id: s.id,
    regionalCenterId: s.regionalCenterId,
    name: s.name,
    vendorNumber: s.vendorNumber,
    serviceCode: s.serviceCode,
    subCode: s.subCode,
    unit: s.unit,
    kind: s.kind,
    active: s.active,
    currentRate: started[0] ?? null,
    nextRate: upcoming.at(-1) ?? null,
    rates: sorted,
  };
}

/** Clients with an authorization under one of this center's services that has not ended. */
async function clientsWithOpenAuthorizations(tx: Tx, id: string): Promise<number> {
  const [r] = await tx.execute<{ n: number }>(sql`
    select count(distinct a.client_id)::int as n
    from app.authorizations a join app.vendor_services s on s.id = a.vendor_service_id
    where s.regional_center_id = ${id} and a.status <> 'ended'`);
  return r!.n;
}

async function loadDetail(tx: Tx, id: string): Promise<RegionalCenterDetail | null> {
  const [center] = await tx.select().from(regionalCenters).where(eq(regionalCenters.id, id));
  if (!center) return null;
  const services = await tx
    .select()
    .from(vendorServices)
    .where(eq(vendorServices.regionalCenterId, id))
    .orderBy(desc(vendorServices.active), vendorServices.name);
  const rates = services.length
    ? await tx
        .select({
          ...getTableColumns(vendorServiceRates),
          invoiced: sql<boolean>`app.rate_invoiced(${vendorServiceRates.vendorServiceId}, ${vendorServiceRates.effectiveFrom})`,
        })
        .from(vendorServiceRates)
        .where(inArray(vendorServiceRates.vendorServiceId, services.map((s) => s.id)))
    : [];
  const [facts] = await tx.execute<{ today: string; active_clients: number; ending: number }>(sql`
    select current_date::text as today,
      (select count(*)::int from app.clients k where k.regional_center_id = ${id} and k.status = 'active') as active_clients,
      (select count(*)::int from app.authorizations a join app.clients k on k.id = a.client_id
        where k.regional_center_id = ${id} and a.status <> 'ended'
          and a.end_date between current_date and current_date + 30) as ending`);
  const today = facts!.today;
  // Service Coordinators named on active clients. The name joins them; the first email and phone on file go with it.
  const coordinators = await tx
    .select({
      name: clients.coordinatorName,
      email: sql<string | null>`min(${clients.coordinatorEmail})`,
      phone: sql<string | null>`min(${clients.coordinatorPhone})`,
      clients: sql<number>`count(*)::int`,
    })
    .from(clients)
    .where(and(eq(clients.regionalCenterId, id), eq(clients.status, "active"), sql`${clients.coordinatorName} is not null`))
    .groupBy(clients.coordinatorName)
    .orderBy(clients.coordinatorName);
  return {
    ...centerOut(center),
    serviceCount: services.filter((s) => s.active).length,
    serviceKinds: [...new Set(services.filter((s) => s.active && s.kind).map((s) => s.kind!))].sort(),
    activeClients: facts!.active_clients,
    authorizationsEnding: facts!.ending,
    clientsWithOpenAuthorizations: await clientsWithOpenAuthorizations(tx, id),
    coordinators: coordinators.map((x) => ({ name: x.name!, email: x.email, phone: x.phone, clients: x.clients })),
    billing: await centerBillingNow(tx, center),
    services: services.map((s) =>
      serviceOut(s, rates.filter((r) => r.vendorServiceId === s.id).map(rateOut), today),
    ),
  };
}

const NOT_FOUND = "No Regional Center with that ID";
const RATE_SAME_DAY = "This service already has a rate that starts on that date. Remove that rate first, or choose another date.";

export function settingsRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/regional-centers", async (c) => {
    const rows = await inTenant(c, (tx) =>
      tx
        .select({
          center: regionalCenters,
          // Qualified by hand: inside the subquery an interpolated column renders as a bare "id".
          serviceCount: sql<number>`(select count(*)::int from app.vendor_services s
            where s.regional_center_id = regional_centers.id and s.active)`,
          activeClients: sql<number>`(select count(*)::int from app.clients k
            where k.regional_center_id = regional_centers.id and k.status = 'active')`,
          serviceKinds: sql<ClientService[]>`(select coalesce(array_agg(distinct s.kind order by s.kind) filter (where s.kind is not null), '{}')
            from app.vendor_services s where s.regional_center_id = regional_centers.id and s.active)`,
        })
        .from(regionalCenters)
        .orderBy(desc(regionalCenters.active), regionalCenters.name),
    );
    const items: RegionalCenterSummary[] = rows.map((x) => ({
      ...centerOut(x.center),
      serviceCount: x.serviceCount,
      serviceKinds: x.serviceKinds,
      activeClients: x.activeClients,
    }));
    return c.json({ items });
  });

  r.get("/regional-centers/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const detail = await inTenant(c, (tx) => loadDetail(tx, id));
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  r.post("/regional-centers", async (c) => {
    const changes = parseCenter(await c.req.json().catch(() => null), true);
    const created = await inTenant(c, async (tx) => {
      const [row] = await tx
        .insert(regionalCenters)
        .values({ ...changes, name: changes.name ?? "", createdBy: c.var.userId })
        .returning();
      await tx.insert(auditEvents).values(audit(c, "create", "regional_center", row!.id));
      return row!;
    });
    return c.json(centerOut(created), 201);
  });

  // Only the fields sent change.
  r.patch("/regional-centers/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const changes = parseCenter(await c.req.json().catch(() => null), false);
    const updated = await inTenant(c, async (tx) => {
      if (changes.active === false) {
        const open = await clientsWithOpenAuthorizations(tx, id);
        if (open) {
          throw new Invalid(
            `${open === 1 ? "1 individual still has" : `${open} individuals still have`} an open authorization with this Regional Center. End those authorizations first`,
          );
        }
      }
      const [row] = await tx
        .update(regionalCenters)
        .set({ ...changes, updatedAt: new Date(), updatedBy: c.var.userId })
        .where(eq(regionalCenters.id, id))
        .returning();
      if (row) await tx.insert(auditEvents).values(audit(c, "update", "regional_center", row.id, { fields: Object.keys(changes) }));
      return row;
    });
    return updated ? c.json(centerOut(updated)) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // A vendored service and its first rate, together.
  r.post("/regional-centers/:id/services", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const { service, rate } = parseService(await c.req.json().catch(() => null));
    const created = await inTenant(c, async (tx) => {
      const [center] = await tx.select({ id: regionalCenters.id }).from(regionalCenters).where(eq(regionalCenters.id, id));
      if (!center) return null;
      const [row] = await tx
        .insert(vendorServices)
        .values({ ...service, regionalCenterId: id, createdBy: c.var.userId })
        .returning();
      await tx.insert(vendorServiceRates).values({ ...rate, vendorServiceId: row!.id, createdBy: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "create", "vendor_service", row!.id));
      return loadDetail(tx, id);
    });
    return created ? c.json(created, 201) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // A new rate with its start date. Earlier rates stay for corrections and audits.
  r.post("/vendor-services/:id/rates", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "No service with that ID");
    const rate = parseRate(await c.req.json().catch(() => null));
    const detail = await inTenant(c, async (tx) => {
      const [same] = await tx
        .select({ id: vendorServiceRates.id })
        .from(vendorServiceRates)
        .where(and(eq(vendorServiceRates.vendorServiceId, id), eq(vendorServiceRates.effectiveFrom, rate.effectiveFrom)));
      if (same) throw new Invalid(RATE_SAME_DAY);
      const [svc] = await tx.select().from(vendorServices).where(eq(vendorServices.id, id));
      if (!svc) return null;
      await tx.insert(vendorServiceRates).values({ ...rate, vendorServiceId: id, createdBy: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "update", "vendor_service", id, { addedRateFrom: rate.effectiveFrom }));
      return loadDetail(tx, svc.regionalCenterId);
    });
    return detail ? c.json(detail, 201) : fail(c, 404, "NOT_FOUND", "No service with that ID");
  });

  // A rate can be removed until a month is invoiced at it; the database enforces it.
  r.delete("/vendor-services/:id/rates/:rateId", async (c) => {
    const { id, rateId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(rateId)) return fail(c, 404, "NOT_FOUND", "No rate with that ID");
    try {
      const detail = await inTenant(c, async (tx) => {
        const [svc] = await tx.select().from(vendorServices).where(eq(vendorServices.id, id));
        if (!svc) return null;
        const removed = await tx
          .delete(vendorServiceRates)
          .where(and(eq(vendorServiceRates.id, rateId), eq(vendorServiceRates.vendorServiceId, id)))
          .returning({ effectiveFrom: vendorServiceRates.effectiveFrom });
        if (!removed.length) return null;
        await tx.insert(auditEvents).values(audit(c, "update", "vendor_service", id, { removedRateFrom: removed[0]!.effectiveFrom }));
        return loadDetail(tx, svc.regionalCenterId);
      });
      return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", "No rate with that ID");
    } catch (e) {
      if (pgCode(e) === "42501") return fail(c, 400, "RATE_INVOICED", "A month has been invoiced at this rate, so it is kept. Add a new rate with the date the right one starts.");
      throw e;
    }
  });

  return r;
}
