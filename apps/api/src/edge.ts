// TEN-02: the two questions the edge (Caddy) asks before it serves a host.
// Served on their own port (INTERNAL_PORT), which a NetworkPolicy opens to
// Caddy only; the public API port never answers them.
//
//   GET /tls-ask?domain=<host>   May Caddy get a certificate for this host?
//   GET /route                   Which app serves the host in X-Forwarded-Host?
//
// Both say yes only for an agency in onboarding or active status, the same
// rule the public API uses, so a suspended or closed agency's address gets no
// new certificate and no traffic. Neither ever returns a tenant id or name.
import { Hono } from "hono";
import { resolveTenant, type Db } from "@tendline/db";
import { DOMAIN_KIND_APP } from "@tendline/contracts";

const SERVED = new Set(["onboarding", "active"]);

/** The header the route answer carries. Caddy removes any copy the browser sent before it asks. */
export const EDGE_APP_HEADER = "X-Tendline-App";

export function createEdgeApp(opts: { db: Db }) {
  const app = new Hono();

  const served = async (host: string | undefined) => {
    if (!host) return null;
    const tenant = await resolveTenant(opts.db, host);
    return tenant && SERVED.has(tenant.tenantStatus) ? tenant : null;
  };

  app.get("/tls-ask", async (c) => {
    const domain = c.req.query("domain");
    if (!domain) return c.body(null, 400);
    return c.body(null, (await served(domain)) ? 200 : 404);
  });

  // Caddy's forward_auth sends the visitor's host as X-Forwarded-Host.
  app.get("/route", async (c) => {
    const tenant = await served(c.req.header("x-forwarded-host"));
    if (!tenant) return c.body(null, 404);
    c.header(EDGE_APP_HEADER, DOMAIN_KIND_APP[tenant.domainKind]);
    return c.body(null, 200);
  });

  app.notFound((c) => c.body(null, 404));
  return app;
}
