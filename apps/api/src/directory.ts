// STAFF-07: the staff directory. Every staff member finds a colleague's work
// phone and email. Active staff only, and only what a colleague needs: name,
// job title, region, phone, email and photo. Never an address, pay,
// credentials or anything about clients.
import { Hono } from "hono";
import { and, asc, eq, ilike, isNotNull, or, sql } from "drizzle-orm";
import { staff, withTenant, type Db } from "@tendline/db";
import type { Directory } from "@tendline/contracts";
import { type Env, zoneOf } from "./http.ts";
import { photosOf } from "./photos.ts";

/** LIKE wildcards typed in the search box match themselves. */
const literal = (s: string) => s.replace(/[\\%_]/g, (m) => `\\${m}`);

export function directoryRoutes(db: Db) {
  const r = new Hono<Env>();

  r.get("/directory", async (c) => {
    const q = (c.req.query("q") ?? "").trim().slice(0, 100);
    const region = (c.req.query("region") ?? "").trim().slice(0, 100);
    const body = await withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, async (tx): Promise<Directory> => {
      const like = `%${literal(q)}%`;
      const rows = await tx
        .select({ id: staff.id, name: staff.name, title: staff.title, region: staff.region, phone: staff.phone, email: staff.email })
        .from(staff)
        .where(
          and(
            eq(staff.active, true),
            q ? or(ilike(staff.name, like), ilike(staff.title, like), ilike(staff.email, like)) : undefined,
            region ? eq(staff.region, region) : undefined,
          ),
        )
        .orderBy(asc(staff.name));
      const photos = await photosOf(tx, "staffId", rows.map((p) => p.id));
      const regions = await tx
        .selectDistinct({ region: staff.region })
        .from(staff)
        .where(and(eq(staff.active, true), isNotNull(staff.region), sql`${staff.region} <> ''`))
        .orderBy(asc(staff.region));
      return {
        items: rows.map((p) => ({ ...p, region: p.region || null, phone: p.phone || null, photoId: photos.get(p.id) ?? null })),
        regions: regions.map((r) => r.region!),
      };
    });
    return c.json(body);
  });

  return r;
}
