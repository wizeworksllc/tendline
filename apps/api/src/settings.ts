// Regional Centers, their vendored services and rates (PLAT-07).
import { Hono, type Context } from "hono";
import { and, desc, eq, getTableColumns, inArray, isNotNull, sql, type SQL } from "drizzle-orm";
import {
  auditEvents,
  facilities,
  regionalCenters,
  vendorServiceRates,
  vendorServices,
  withTenant,
  type Db,
  type Tx,
} from "@tendline/db";
import { worksheetFits, type ClientService, type RegionalCenter, type PartnerServiceList, type PartnerServices, type RegionalCenterDetail, type RegionalCenterSummary, type VendorRate, type VendorService, type VendorServiceList, type VendorServiceRow } from "@tendline/contracts";
import { changedFields } from "./audit.ts";
import { type Env, fail, pgCode, UUID, zoneOf } from "./http.ts";
import { Invalid, parseCenter, parseRate, parseService, parseServiceChange } from "./parse.ts";

type Entity = "regional_center" | "vendor_service";

const audit = (c: Context<Env>, action: "create" | "update", entity: Entity, entityId: string, detail = {}) => ({
  actorType: c.var.userId ? ("staff" as const) : ("system" as const),
  actorId: c.var.userId,
  action,
  entity,
  entityId,
  detail,
});

export const centerOut = (r: typeof regionalCenters.$inferSelect): RegionalCenter => ({
  id: r.id,
  name: r.name,
  shortName: r.shortName,
  counties: r.counties,
  invoiceMethod: r.invoiceMethod,
  worksheetGrouping: r.worksheetGrouping,
  unitRounding: r.unitRounding,
  unitsPeriod: r.unitsPeriod,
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
function serviceOut(s: typeof vendorServices.$inferSelect & Pick<VendorService, "invoiced" | "authorized" | "openFor">, rates: VendorRate[], today: string): VendorService {
  const sorted = [...rates].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  const started = sorted.filter((r) => r.effectiveFrom <= today);
  const upcoming = sorted.filter((r) => r.effectiveFrom > today);
  return {
    id: s.id,
    regionalCenterId: s.regionalCenterId,
    facilityId: s.facilityId,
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
    invoiced: s.invoiced,
    authorized: s.authorized,
    openFor: s.openFor,
  };
}

/** Clients with an authorization under one of this center's services that has not ended. */
export async function clientsWithOpenAuthorizations(tx: Tx, id: string): Promise<number> {
  const [r] = await tx.execute<{ n: number }>(sql`
    select count(distinct a.client_id)::int as n
    from app.authorizations a join app.vendor_services s on s.id = a.vendor_service_id
    where s.regional_center_id = ${id} and a.status <> 'ended'`);
  return r!.n;
}

/** What already uses a service: an invoiced month, an authorization, and how many individuals have one still open. */
const uses = {
  invoiced: sql<boolean>`app.rate_invoiced(vendor_services.id, '-infinity')`,
  // vendor_services.id by hand: inside a subquery the column alone would be the authorization's.
  authorized: sql<boolean>`exists (select 1 from app.authorizations a where a.vendor_service_id = vendor_services.id)`,
  openFor: sql<number>`(select count(distinct a.client_id)::int from app.authorizations a where a.vendor_service_id = vendor_services.id and a.status <> 'ended')`,
};

/** Services with every rate, those in use first and then by name: one center's, or with no filter the whole agency's. */
export async function loadServices(tx: Tx, of?: SQL): Promise<VendorService[]> {
  const services = await tx
    .select({ ...getTableColumns(vendorServices), ...uses })
    .from(vendorServices)
    .where(of)
    .orderBy(desc(vendorServices.active), vendorServices.name);
  if (!services.length) return [];
  const rates = await tx
    .select({
      ...getTableColumns(vendorServiceRates),
      invoiced: sql<boolean>`app.rate_invoiced(${vendorServiceRates.vendorServiceId}, ${vendorServiceRates.effectiveFrom})`,
    })
    .from(vendorServiceRates)
    .where(inArray(vendorServiceRates.vendorServiceId, services.map((s) => s.id)));
  const [day] = await tx.execute<{ today: string }>(sql`select current_date::text as today`);
  return services.map((s) => serviceOut(s, rates.filter((r) => r.vendorServiceId === s.id).map(rateOut), day!.today));
}

export async function loadDetail(tx: Tx, id: string): Promise<RegionalCenterDetail | null> {
  const [center] = await tx.select().from(regionalCenters).where(eq(regionalCenters.id, id));
  if (!center) return null;
  const services = await loadServices(tx, eq(vendorServices.regionalCenterId, id));
  const [facts] = await tx.execute<{ active_clients: number }>(sql`
    select count(*)::int as active_clients from app.clients k where k.regional_center_id = ${id} and k.status = 'active'`);
  return {
    ...centerOut(center),
    serviceCount: services.filter((s) => s.active).length,
    serviceKinds: [...new Set(services.filter((s) => s.active && s.kind).map((s) => s.kind!))].sort(),
    activeClients: facts!.active_clients,
    services,
  };
}

const NOT_FOUND = "No Regional Center with that ID";
const DOES_NOT_FIT = "The worksheet can't be laid out that way yet, so it does not match. Tell Tendline support first";
const NO_SERVICE = "No service with that ID";
const NO_PARTNER = "No community partner with that ID";
const PARTNER_CODES_TAKEN = "This community partner already has a service with that service code and sub-code";
const CODES_TAKEN = "This Regional Center already has a service with that vendor number, service code and sub-code";
const CODES_INVOICED = "A month was invoiced with this service's vendor number and codes, so they are kept. End this service and add a new one";
const UNIT_USED = "An authorization counts its units this way, so the unit is kept. End this service and add a new one";
const RATE_SAME_DAY = "This service already has a rate that starts on that date. Remove that rate first, or choose another date.";

/** What a change to a service answers with: its Regional Center, or its partner's services (D-179). */
async function ownerOf(tx: Tx, s: { regionalCenterId: string | null; facilityId: string | null }): Promise<RegionalCenterDetail | PartnerServices | null> {
  if (s.regionalCenterId) return loadDetail(tx, s.regionalCenterId);
  return { services: await loadServices(tx, eq(vendorServices.facilityId, s.facilityId!)) };
}

/** D-179: a service belongs to a Regional Center or to a community partner place. */
export type ServiceOwner = { regionalCenterId: string } | { facilityId: string };

export async function addService(tx: Tx, c: Context<Env>, owner: ServiceOwner, { service, rate }: ReturnType<typeof parseService>) {
  const [row] = await tx
    .insert(vendorServices)
    .values({ ...service, ...owner, createdBy: c.var.userId })
    .returning();
  await tx.insert(vendorServiceRates).values({ ...rate, vendorServiceId: row!.id, createdBy: c.var.userId });
  await tx.insert(auditEvents).values(audit(c, "create", "vendor_service", row!.id));
}

async function addRate(tx: Tx, c: Context<Env>, serviceId: string, rate: ReturnType<typeof parseRate>) {
  const [same] = await tx
    .select({ id: vendorServiceRates.id })
    .from(vendorServiceRates)
    .where(and(eq(vendorServiceRates.vendorServiceId, serviceId), eq(vendorServiceRates.effectiveFrom, rate.effectiveFrom)));
  if (same) throw new Invalid(RATE_SAME_DAY);
  await tx.insert(vendorServiceRates).values({ ...rate, vendorServiceId: serviceId, createdBy: c.var.userId });
}

/** What an invoice or an authorization already uses is kept. The database holds the same line (0175); this says why. */
async function refuseUsed(tx: Tx, id: string, fields: string[]) {
  const [used] = await tx.select(uses).from(vendorServices).where(eq(vendorServices.id, id));
  if (used!.invoiced && ["vendorNumber", "serviceCode", "subCode"].some((f) => fields.includes(f))) throw new Invalid(CODES_INVOICED);
  if (used!.authorized && fields.includes("unit")) throw new Invalid(UNIT_USED);
}

/** A service, like a center, ends only when nobody has an open authorization for it. */
async function refuseOpen(tx: Tx, id: string) {
  const [{ openFor } = { openFor: 0 }] = await tx.select({ openFor: uses.openFor }).from(vendorServices).where(eq(vendorServices.id, id));
  if (openFor) {
    throw new Invalid(`${openFor === 1 ? "1 individual still has" : `${openFor} individuals still have`} an open authorization for this service. End those authorizations first`);
  }
}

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

  // D-114: with the first service it pays for, when that is known.
  r.post("/regional-centers", async (c) => {
    const body = (await c.req.json().catch(() => null)) as { service?: unknown } | null;
    const changes = parseCenter(body, true);
    const first = body?.service === undefined ? null : parseService(body.service);
    const created = await inTenant(c, async (tx) => {
      const [row] = await tx
        .insert(regionalCenters)
        .values({ ...changes, name: changes.name ?? "", createdBy: c.var.userId })
        .returning();
      await tx.insert(auditEvents).values(audit(c, "create", "regional_center", row!.id));
      if (first) await addService(tx, c, { regionalCenterId: row!.id }, first);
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
      // Thrown inside the transaction, so none of the change stays.
      if (row && changes.layoutCheckedOn && !worksheetFits(row)) throw new Invalid(DOES_NOT_FIT);
      if (row) await tx.insert(auditEvents).values(audit(c, "update", "regional_center", row.id, { fields: Object.keys(changes) }));
      return row;
    });
    return updated ? c.json(centerOut(updated)) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // A vendored service and its first rate, together.
  r.post("/regional-centers/:id/services", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseService(await c.req.json().catch(() => null));
    const created = await inTenant(c, async (tx) => {
      const [center] = await tx.select({ id: regionalCenters.id }).from(regionalCenters).where(eq(regionalCenters.id, id));
      if (!center) return null;
      await addService(tx, c, { regionalCenterId: id }, input);
      return loadDetail(tx, id);
    });
    return created ? c.json(created, 201) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // D-179: every partner's services, for the authorization form, which offers them beside the center's.
  r.get("/partner-services", async (c) => {
    const items = await inTenant(c, async (tx): Promise<PartnerServiceList["items"]> => {
      const places = await tx.select({ id: facilities.id, name: facilities.name, active: facilities.active }).from(facilities);
      const byId = new Map(places.map((p) => [p.id, p]));
      return (await loadServices(tx, isNotNull(vendorServices.facilityId))).map((s) => ({ ...s, partner: byId.get(s.facilityId!)! }));
    });
    return c.json({ items } satisfies PartnerServiceList);
  });

  // D-179: the services a community partner place pays for, with every rate.
  r.get("/partners/:id/services", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_PARTNER);
    const body = await inTenant(c, async (tx): Promise<PartnerServices | null> => {
      const [place] = await tx.select({ id: facilities.id }).from(facilities).where(eq(facilities.id, id));
      return place ? { services: await loadServices(tx, eq(vendorServices.facilityId, id)) } : null;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_PARTNER);
  });

  // D-179: a partner's service and its first rate, as at a Regional Center. A vendor number is optional here.
  r.post("/partners/:id/services", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_PARTNER);
    const input = parseService(await c.req.json().catch(() => null), true);
    try {
      const body = await inTenant(c, async (tx): Promise<PartnerServices | null> => {
        const [place] = await tx.select({ id: facilities.id }).from(facilities).where(eq(facilities.id, id));
        if (!place) return null;
        await addService(tx, c, { facilityId: id }, input);
        return { services: await loadServices(tx, eq(vendorServices.facilityId, id)) };
      });
      return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", NO_PARTNER);
    } catch (e) {
      if (pgCode(e) === "23505") return fail(c, 400, "DUPLICATE", PARTNER_CODES_TAKEN);
      throw e;
    }
  });

  // D-147: every service at every center, for the Services page. The same readers as one center's services.
  r.get("/vendor-services", async (c) => {
    const items = await inTenant(c, async (tx): Promise<VendorServiceRow[]> => {
      const centers = await tx
        .select({ id: regionalCenters.id, name: regionalCenters.name, shortName: regionalCenters.shortName, active: regionalCenters.active })
        .from(regionalCenters);
      const byId = new Map(centers.map((x) => [x.id, x]));
      // D-179: a partner's services are on its own page.
      return (await loadServices(tx, isNotNull(vendorServices.regionalCenterId))).map((s) => ({ ...s, center: byId.get(s.regionalCenterId!)! }));
    });
    return c.json({ items } satisfies VendorServiceList);
  });

  // D-114: fix a service, end it or use it again, and give it a new rate. Only the fields sent change.
  r.patch("/vendor-services/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_SERVICE);
    const { service, rate } = parseServiceChange(await c.req.json().catch(() => null));
    try {
      const detail = await inTenant(c, async (tx) => {
        const [was] = await tx.select().from(vendorServices).where(eq(vendorServices.id, id)).for("update");
        if (!was) return null;
        // D-179: only a partner's service may have no vendor number.
        if (was.regionalCenterId && service.vendorNumber === null) throw new Invalid("Enter the vendor number. A Regional Center's service needs one");
        const fields = changedFields(was, service);
        await refuseUsed(tx, id, fields);
        if (service.active === false) await refuseOpen(tx, id);
        if (fields.length) await tx.update(vendorServices).set({ ...service, updatedAt: new Date(), updatedBy: c.var.userId }).where(eq(vendorServices.id, id));
        if (rate) await addRate(tx, c, id, rate);
        if (fields.length || rate) await tx.insert(auditEvents).values(audit(c, "update", "vendor_service", id, { fields, ...(rate && { addedRateFrom: rate.effectiveFrom }) }));
        return ownerOf(tx, was);
      });
      return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NO_SERVICE);
    } catch (e) {
      if (pgCode(e) === "23505") return fail(c, 400, "DUPLICATE", CODES_TAKEN);
      throw e;
    }
  });

  // A new rate with its start date. Earlier rates stay for corrections and audits.
  r.post("/vendor-services/:id/rates", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_SERVICE);
    const rate = parseRate(await c.req.json().catch(() => null));
    const detail = await inTenant(c, async (tx) => {
      const [svc] = await tx.select().from(vendorServices).where(eq(vendorServices.id, id));
      if (!svc) return null;
      await addRate(tx, c, id, rate);
      await tx.insert(auditEvents).values(audit(c, "update", "vendor_service", id, { addedRateFrom: rate.effectiveFrom }));
      return ownerOf(tx, svc);
    });
    return detail ? c.json(detail, 201) : fail(c, 404, "NOT_FOUND", NO_SERVICE);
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
        return ownerOf(tx, svc);
      });
      return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", "No rate with that ID");
    } catch (e) {
      if (pgCode(e) === "42501") return fail(c, 400, "RATE_INVOICED", "A month has been invoiced at this rate, so it is kept. Add a new rate with the date the right one starts.");
      throw e;
    }
  });

  return r;
}
