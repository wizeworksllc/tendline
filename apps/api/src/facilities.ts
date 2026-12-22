// The places on Community partners (VISIT-10, CLIENT-01). Group homes, day programs and
// supported living sites. A visit at one checks in by the phone's location
// against the facility's address, so each address is geocoded when it is
// saved or changed. The list is open to all staff, to name a client's
// facility and book visits there; only those who change settings change it.
import { Hono, type Context } from "hono";
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { auditEvents, clients, customers, facilities, facilityHours, withTenant, type Db, type Tx } from "@tendline/db";
import { roleCan, type AvailabilityWindow, type Facility, type FacilityAdded, type FacilityHours, type FacilityList, type Weekday } from "@tendline/contracts";
import type { GeocodingAdapter } from "@tendline/adapter-geocoding";
import { audit, changedFields } from "./audit.ts";
import { parseWeek, zone } from "./availability.ts";
import { type Env, fail, pgCode, pgTable, UUID, zoneOf } from "./http.ts";
import { Invalid, parseFacility, parseNewFacility } from "./parse.ts";
import { photosOf } from "./photos.ts";
import { addCustomer } from "./private-pay.ts";

const NOT_FOUND = "No facility with that ID";
const DUPLICATE = "There is already a facility with that name";
const DUPLICATE_CUSTOMER = "There is already a private-pay customer with that name. Choose Another customer, then pick it";

/** D-127: the hours each of these facilities is open, in week order. */
export async function hoursOf(tx: Tx, ids: string[]): Promise<Map<string, AvailabilityWindow[]>> {
  const out = new Map<string, AvailabilityWindow[]>(ids.map((id) => [id, []]));
  if (!ids.length) return out;
  const rows = await tx
    .select({ facilityId: facilityHours.facilityId, weekday: facilityHours.weekday, starts: facilityHours.starts, ends: facilityHours.ends })
    .from(facilityHours)
    .where(inArray(facilityHours.facilityId, ids))
    .orderBy(asc(facilityHours.weekday), asc(facilityHours.starts));
  for (const h of rows) out.get(h.facilityId)!.push({ weekday: h.weekday as Weekday, starts: h.starts.slice(0, 5), ends: h.ends.slice(0, 5) });
  return out;
}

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
  const hours = await hoursOf(tx, rows.map((r) => r.f.id));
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
    hours: hours.get(f.id)!,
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

  // D-127: the hours it is open, on the agency's clock.
  const week = async (tx: Tx, id: string): Promise<FacilityHours> => ({ windows: (await hoursOf(tx, [id])).get(id)!, zone: await zone(tx) });

  r.get("/facilities/:id/hours", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx) => {
      const [was] = await tx.select({ id: facilities.id }).from(facilities).where(eq(facilities.id, id));
      return was ? week(tx, id) : null;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // The whole week at once. Empty: open at any time.
  r.put("/facilities/:id/hours", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const windows = parseWeek(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const [was] = await tx.select({ id: facilities.id }).from(facilities).where(eq(facilities.id, id));
      if (!was) return null;
      await tx.delete(facilityHours).where(eq(facilityHours.facilityId, id));
      if (windows.length) await tx.insert(facilityHours).values(windows.map((w) => ({ facilityId: id, ...w })));
      await tx.insert(auditEvents).values(audit(c, "update", "facility", id, null, { hours: windows.length }));
      return week(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  return r;
}
