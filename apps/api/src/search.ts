// The search palette's index (PLAT-05). The palette filters in the browser, so
// the words typed never reach a URL, a log or this server. Client names are
// PHI: reading them writes an audit event (PLAT-03).
import { Hono } from "hono";
import { asc } from "drizzle-orm";
import { auditEvents, clients, staff, withTenant, type Db } from "@tendline/db";
import type { SearchIndex } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { zoneOf, type Env } from "./http.ts";

export function searchRoutes(db: Db) {
  const r = new Hono<Env>();

  r.get("/search-index", async (c) => {
    const body = await withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, async (tx): Promise<SearchIndex> => {
      const clientRows = await tx
        .select({
          id: clients.id,
          firstName: clients.firstName,
          lastName: clients.lastName,
          preferredName: clients.preferredName,
          uci: clients.uci,
          status: clients.status,
        })
        .from(clients)
        .orderBy(asc(clients.lastName), asc(clients.firstName));
      const staffRows = await tx
        .select({ id: staff.id, name: staff.name, title: staff.title, active: staff.active })
        .from(staff)
        .orderBy(asc(staff.name));
      await tx.insert(auditEvents).values(audit(c, "view", "client", null, null, { list: "search", count: clientRows.length }));
      return { clients: clientRows, staff: staffRows };
    });
    c.header("Cache-Control", "no-store");
    return c.json(body);
  });

  return r;
}
