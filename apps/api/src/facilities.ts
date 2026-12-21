// The places on Community partners (VISIT-10, CLIENT-01). Group homes, day programs and
// supported living sites. A visit at one checks in by the phone's location
// against the facility's address, so each address is geocoded when it is
// saved or changed. The list is open to all staff, to name a client's
// facility and book visits there; only those who change settings change it.
import { Hono, type Context } from "hono";
import { asc, desc, eq, sql } from "drizzle-orm";
import { auditEvents, clients, customers, facilities, withTenant, type Db, type Tx } from "@tendline/db";
import { roleCan, type Facility, type FacilityAdded, type FacilityList } from "@tendline/contracts";
import type { GeocodingAdapter } from "@tendline/adapter-geocoding";
import { audit, changedFields } from "./audit.ts";
import { type Env, fail, pgCode, pgTable, UUID, zoneOf } from "./http.ts";
import { Invalid, parseFacility, parseNewFacility } from "./parse.ts";
import { photosOf } from "./photos.ts";
import { addCustomer } from "./private-pay.ts";

const NOT_FOUND = "No facility with that ID";
const DUPLICATE = "There is already a facility with that name";
const DUPLICATE_CUSTOMER = "There is already a private-pay customer with that name. Choose Another customer, then pick it";

/** Every facility, active ones first, or the one with an ID. */
export async function listFacilities(tx: Tx, only?: string): Promise<Facility[]> {
  const rows = await tx
    .select({
      f: facilities,
      customerName: customers.name,
      clients: sql<number>`(select count(*)::int from ${clients} where ${clients.facilityId} = ${facilities.id} and ${clients.status} = 'active')`,
    })
    .from(facilities)
    .leftJoin(customers, eq(customers.id, facilities.customerId))
    .where(only ? eq(facilities.id, only) : undefined)
    .orderBy(desc(facilities.active), asc(facilities.name));
  const photos = await photosOf(tx, "facilityId", rows.map((r) => r.f.id));
  return rows.map(({ f, customerName, clients: count }) => ({
    id: f.id,
    name: f.name,
    type: f.type,
    addressLine: f.addressLine,
    city: f.city,
    zip: f.zip,
    phone: f.phone,
    mapped: f.addressLat !== null,
    radiusMeters: f.addressRadiusM,
    customer: f.customerId && customerName ? { id: f.customerId, name: customerName } : null,
    active: f.active,
    clients: count,
    photoId: photos.get(f.id) ?? null,
  }));
}

async function customerExists(tx: Tx, id: string | null | undefined) {
  if (!id) return;
  const [found] = await tx.select({ id: customers.id }).from(customers).where(eq(customers.id, id));
  if (!found) throw new Invalid("Choose one of the agency's private-pay customers");
}

export function facilityRoutes(db: Db, geocoding: GeocodingAdapter) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) =>
    withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const pointOf = async (a: { addressLine: string; city: string; zip: string }) => {
    const p = await geocoding.locate({ line: a.addressLine, city: a.city, zip: a.zip });
    return { addressLat: p?.lat ?? null, addressLng: p?.lng ?? null };
  };

  r.get("/facilities", async (c) => {
    const items = await inTenant(c, listFacilities);
    return c.json({ items } satisfies FacilityList);
  });

  r.post("/facilities", async (c) => {
    const { payer, ...input } = parseNewFacility(await c.req.json().catch(() => null));
    // D-111: a place that pays for itself gets a customer record, which is Billing's to write.
    if (payer && !roleCan(c.var.roles, "billing_worksheets", "write")) return fail(c, 403, "FORBIDDEN", "Your role can't add a private-pay customer");
    const point = await pointOf({ addressLine: input.addressLine!, city: input.city!, zip: input.zip! });
    try {
      const body = await inTenant(c, async (tx): Promise<FacilityAdded> => {
        await customerExists(tx, input.customerId);
        const { radiusMeters, ...rest } = input;
        const [made] = await tx
          .insert(facilities)
          .values({
            ...rest,
            name: input.name!,
            type: input.type!,
            addressLine: input.addressLine!,
            city: input.city!,
            zip: input.zip!,
            addressRadiusM: radiusMeters ?? null,
            ...point,
            createdBy: c.var.userId,
            updatedBy: c.var.userId,
          })
          .returning({ id: facilities.id });
        await tx.insert(auditEvents).values(audit(c, "create", "facility", made!.id, null, { fields: Object.keys(input) }));
        const customerId = payer ? await addCustomer(tx, c, { facilityId: made!.id, ...payer }) : null;
        return { id: made!.id, customerId, items: await listFacilities(tx) };
      });
      return c.json(body, 201);
    } catch (e) {
      if (pgCode(e) === "23505") return fail(c, 400, "DUPLICATE", pgTable(e) === "customers" ? DUPLICATE_CUSTOMER : DUPLICATE);
      throw e;
    }
  });

  // Only the fields sent change. A changed address is geocoded again; until it is found, check-in there is flagged.
  r.patch("/facilities/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseFacility(await c.req.json().catch(() => null), false);
    try {
      const items = await inTenant(c, async (tx) => {
        const [was] = await tx.select().from(facilities).where(eq(facilities.id, id));
        if (!was) return null;
        await customerExists(tx, input.customerId);
        const { radiusMeters, ...rest } = input;
        const next = { addressLine: input.addressLine ?? was.addressLine, city: input.city ?? was.city, zip: input.zip ?? was.zip };
        const moved = next.addressLine !== was.addressLine || next.city !== was.city || next.zip !== was.zip;
        await tx
          .update(facilities)
          .set({
            ...rest,
            ...(radiusMeters !== undefined ? { addressRadiusM: radiusMeters } : {}),
            ...(moved ? await pointOf(next) : {}),
            updatedAt: new Date(),
            updatedBy: c.var.userId,
          })
          .where(eq(facilities.id, id));
        await tx.insert(auditEvents).values(audit(c, "update", "facility", id, null, { fields: changedFields({ ...was, radiusMeters: was.addressRadiusM }, input) }));
        return listFacilities(tx);
      });
      return items ? c.json({ items } satisfies FacilityList) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
    } catch (e) {
      if (pgCode(e) === "23505") return fail(c, 400, "DUPLICATE", DUPLICATE);
      throw e;
    }
  });

  return r;
}
