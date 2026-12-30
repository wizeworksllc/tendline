// AUTH-06, D-54: renewal requests to the Regional Center. A request is written
// as a draft, downloaded as a PDF, sent by staff through the Regional Center's
// own channel, marked sent, and then answered. Tendline never emails it: it
// names the client. Every read and change is audited (PLAT-03).
import { Hono, type Context } from "hono";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { agencySettings, auditEvents, authorizations, clients, regionalCenters, renewalRequests, staff, vendorServices, withTenant, type Db, type Tx } from "@tendline/db";
import type { RenewalDraft, RenewalRequest, UnitsPeriod } from "@tendline/contracts";
import { renewalRequestPdf, type AgencyArt } from "@tendline/documents";
import { terms } from "@tendline/i18n";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { Invalid, parseRenewalDay, parseRenewalRequest } from "./parse.ts";
import { unitsPeriodOf } from "./units.ts";

const sender = alias(staff, "sender");

/** AUTH-06: every renewal request of each authorization, newest first. */
export async function renewalRequestsFor(tx: Tx, authIds: string[]): Promise<Map<string, RenewalRequest[]>> {
  const out = new Map<string, RenewalRequest[]>();
  if (!authIds.length) return out;
  const rows = await tx
    .select({ r: renewalRequests, by: { id: staff.id, name: staff.name }, sentBy: { id: sender.id, name: sender.name } })
    .from(renewalRequests)
    .leftJoin(staff, eq(staff.id, renewalRequests.requestedBy))
    .leftJoin(sender, eq(sender.id, renewalRequests.sentBy))
    .where(inArray(renewalRequests.authorizationId, authIds))
    .orderBy(desc(renewalRequests.requestedAt));
  for (const { r, by, sentBy } of rows) {
    const list = out.get(r.authorizationId) ?? [];
    list.push({
      id: r.id,
      status: r.status,
      units: r.units,
      startDate: r.startDate,
      endDate: r.endDate,
      reason: r.reason,
      requestedAt: r.requestedAt.toISOString(),
      requestedBy: by?.id ? { id: by.id, name: by.name } : null,
      sentOn: r.sentOn,
      sentBy: sentBy?.id ? { id: sentBy.id, name: sentBy.name } : null,
      answeredOn: r.answeredOn,
    });
    out.set(r.authorizationId, list);
  }
  return out;
}

/** The days of an average month. */
const DAYS_A_MONTH = 365.25 / 12;
const plusDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const codeOf = (s: { serviceCode: string; subCode: string | null }) => (s.subCode ? `${s.serviceCode}-${s.subCode}` : s.serviceCode);

/** The words of a renewal request, in English for the Regional Center. */
function renewalText(x: {
  client: { firstName: string; lastName: string; uci: string | null };
  auth: { number: string; startDate: string; endDate: string; unitsAuthorized: number; unitsUsed: number };
  service: { name: string; serviceCode: string; subCode: string | null };
  ask: { units: number; startDate: string; endDate: string; reason: string | null };
  coordinator: string | null;
  period: UnitsPeriod;
}): string {
  const units = (n: number) => (x.period === "month" ? `${n} units a month` : `${n} units`);
  return [
    `${x.coordinator ? `Dear ${x.coordinator},` : "Hello,"}`,
    "",
    `We ask to renew authorization ${x.auth.number} for ${x.client.firstName} ${x.client.lastName}${x.client.uci ? ` (UCI ${x.client.uci})` : ""}.`,
    "",
    `Service: ${x.service.name}, code ${codeOf(x.service)}`,
    `Now: ${x.auth.startDate} to ${x.auth.endDate}, ${units(x.auth.unitsAuthorized)}, ${x.auth.unitsUsed} used so far`,
    `Asked for: ${x.ask.startDate} to ${x.ask.endDate}, ${units(x.ask.units)}`,
    "",
    `Why: ${x.ask.reason ?? "[Why the client still needs this service]"}`,
  ].join("\n");
}

/** The authorization with its service, client and Regional Center, or null. */
async function authorizationOf(tx: Tx, clientId: string, authId: string) {
  const [row] = await tx
    .select({ a: authorizations, service: vendorServices, client: clients, center: { name: regionalCenters.name }, period: unitsPeriodOf(authorizations.vendorServiceId) })
    .from(authorizations)
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .innerJoin(clients, eq(clients.id, authorizations.clientId))
    .innerJoin(regionalCenters, eq(regionalCenters.id, clients.regionalCenterId))
    .where(and(eq(authorizations.id, authId), eq(authorizations.clientId, clientId)));
  return row ?? null;
}

export interface RenewalOptions {
  /** The agency's name from its branding, when Settings: General has no legal name. */
  agencyName: (c: Context<Env>) => Promise<string>;
  /** WEB-08: the agency's logo, icon and wordmark for the PDF. */
  art: (c: Context, tx: Tx) => Promise<AgencyArt>;
}

const NO_AUTH = "No authorization with that ID";
const NO_REQUEST = "No renewal request with that ID";

export function renewalRoutes(db: Db, opts: RenewalOptions) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const today = async (tx: Tx) => (await tx.execute<{ d: string }>(sql`select app.viewer_today()::text as d`))[0]!.d;

  /** One request of the authorization, locked for a change, or null. */
  async function requestOf(tx: Tx, clientId: string, authId: string, requestId: string) {
    const [row] = await tx
      .select()
      .from(renewalRequests)
      .where(and(eq(renewalRequests.id, requestId), eq(renewalRequests.authorizationId, authId), eq(renewalRequests.clientId, clientId)))
      .for("update");
    return row ?? null;
  }

  /** The request as the panel shows it. */
  const out = async (tx: Tx, authId: string, requestId: string) => (await renewalRequestsFor(tx, [authId])).get(authId)!.find((x) => x.id === requestId)!;

  // A starting point for the renewal panel: units at the rate used so far, the next period, the coordinator, and the words to send.
  r.get("/clients/:id/authorizations/:authId/renewal-draft", async (c) => {
    const { id, authId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(authId)) return fail(c, 404, "NOT_FOUND", NO_AUTH);
    const body = await inTenant(c, async (tx): Promise<RenewalDraft | null> => {
      const row = await authorizationOf(tx, id, authId);
      if (!row) return null;
      const { a, service, client, period } = row;
      const length = daysBetween(a.startDate, a.endDate) + 1;
      const usedDays = Math.min(daysBetween(a.startDate, await today(tx)) + 1, length);
      const weeklyRate = a.unitsUsed > 0 && usedDays > 0 ? Math.round((a.unitsUsed / usedDays) * 7 * 10) / 10 : null;
      // D-177: units by the month are asked for by the month, at the rate of an average month so far.
      const suggested = !weeklyRate ? a.unitsAuthorized : Math.ceil((a.unitsUsed / usedDays) * (period === "month" ? DAYS_A_MONTH : length) * 4) / 4;
      const asked = (await renewalRequestsFor(tx, [a.id])).get(a.id)?.[0] ?? null;
      const ask = asked ?? { units: suggested, startDate: plusDays(a.endDate, 1), endDate: plusDays(a.endDate, length), reason: null };
      await tx.insert(auditEvents).values(audit(c, "view", "authorization", authId, id, { renewalDraft: true }));
      return {
        units: suggested,
        startDate: plusDays(a.endDate, 1),
        endDate: plusDays(a.endDate, length),
        weeklyRate,
        coordinator: { name: client.coordinatorName, email: client.coordinatorEmail, phone: client.coordinatorPhone },
        text: renewalText({ client, auth: a, service, ask, coordinator: client.coordinatorName, period }),
      };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_AUTH);
  });

  // Writes the draft: units, dates and why. Writing again while a draft is open changes that draft.
  r.post("/clients/:id/authorizations/:authId/renewal-requests", async (c) => {
    const { id, authId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(authId)) return fail(c, 404, "NOT_FOUND", NO_AUTH);
    const ask = parseRenewalRequest(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const [auth] = await tx
        .select({ id: authorizations.id })
        .from(authorizations)
        .where(and(eq(authorizations.id, authId), eq(authorizations.clientId, id), ne(authorizations.status, "ended")))
        .for("update");
      if (!auth) return null;
      const [draft] = await tx
        .update(renewalRequests)
        .set({ ...ask, updatedAt: new Date() })
        .where(and(eq(renewalRequests.authorizationId, authId), eq(renewalRequests.status, "draft")))
        .returning({ id: renewalRequests.id });
      const row = draft ?? (await tx.insert(renewalRequests).values({ authorizationId: authId, clientId: id, ...ask, requestedBy: c.var.userId }).returning({ id: renewalRequests.id }))[0]!;
      await tx.insert(auditEvents).values(audit(c, draft ? "update" : "create", "authorization", authId, id, { renewalRequest: row.id, status: "draft" }));
      return { request: await out(tx, authId, row.id), created: !draft };
    });
    if (!body) return fail(c, 404, "NOT_FOUND", "No open authorization with that ID");
    return c.json(body.request, body.created ? 201 : 200);
  });

  // Staff sent the PDF through the Regional Center's own channel. The authorization shows "Renewal requested" from then on.
  r.post("/clients/:id/authorizations/:authId/renewal-requests/:requestId/sent", async (c) => {
    const { id, authId, requestId } = c.req.param();
    if (![id, authId, requestId].every((x) => UUID.test(x))) return fail(c, 404, "NOT_FOUND", NO_REQUEST);
    const on = parseRenewalDay(await c.req.json().catch(() => null), "Day sent");
    const body = await inTenant(c, async (tx) => {
      const req = await requestOf(tx, id, authId, requestId);
      if (!req) return null;
      if (req.status !== "draft") throw new Invalid("This request was already sent");
      const [d] = await tx.execute<{ today: string; written: string }>(
        sql`select app.viewer_today()::text as today, (${req.requestedAt.toISOString()}::timestamptz at time zone app.viewer_zone())::date::text as written`,
      );
      if (on > d!.today) throw new Invalid("The day sent can't be in the future");
      if (on < d!.written) throw new Invalid("The day sent can't be before the request was written");
      await tx.update(renewalRequests).set({ status: "sent", sentOn: on, sentBy: c.var.userId, updatedAt: new Date() }).where(eq(renewalRequests.id, requestId));
      await tx
        .update(authorizations)
        .set({
          status: sql`case when ${authorizations.status} = 'active' then 'renewal_requested' else ${authorizations.status} end`,
          renewalRequestedAt: sql`coalesce(${authorizations.renewalRequestedAt}, now())`,
          renewalRequestedBy: sql`coalesce(${authorizations.renewalRequestedBy}, ${c.var.userId}::uuid)`,
        })
        .where(eq(authorizations.id, authId));
      await tx.insert(auditEvents).values(audit(c, "update", "authorization", authId, id, { renewalRequest: requestId, status: "sent" }));
      return out(tx, authId, requestId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_REQUEST);
  });

  // The Regional Center answered. A renewed authorization is then added as usual.
  r.post("/clients/:id/authorizations/:authId/renewal-requests/:requestId/answered", async (c) => {
    const { id, authId, requestId } = c.req.param();
    if (![id, authId, requestId].every((x) => UUID.test(x))) return fail(c, 404, "NOT_FOUND", NO_REQUEST);
    const on = parseRenewalDay(await c.req.json().catch(() => null), "Day answered");
    const body = await inTenant(c, async (tx) => {
      const req = await requestOf(tx, id, authId, requestId);
      if (!req) return null;
      if (req.status === "draft") throw new Invalid("Mark the request sent before you record the answer");
      if (req.status === "answered") throw new Invalid("The answer to this request is already recorded");
      if (on > (await today(tx))) throw new Invalid("The day answered can't be in the future");
      if (on < req.sentOn!) throw new Invalid("The day answered can't be before the day it was sent");
      await tx.update(renewalRequests).set({ status: "answered", answeredOn: on, answeredBy: c.var.userId, updatedAt: new Date() }).where(eq(renewalRequests.id, requestId));
      await tx.insert(auditEvents).values(audit(c, "update", "authorization", authId, id, { renewalRequest: requestId, status: "answered" }));
      return out(tx, authId, requestId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_REQUEST);
  });

  // The request as a PDF to send. Private, never cached, audited as an export.
  r.get("/clients/:id/authorizations/:authId/renewal-requests/:requestId/file", async (c) => {
    const { id, authId, requestId } = c.req.param();
    if (![id, authId, requestId].every((x) => UUID.test(x))) return fail(c, 404, "NOT_FOUND", NO_REQUEST);
    const made = await inTenant(c, async (tx) => {
      const row = await authorizationOf(tx, id, authId);
      const [req] = row
        ? await tx
            .select({ r: renewalRequests, by: staff.name })
            .from(renewalRequests)
            .leftJoin(staff, eq(staff.id, renewalRequests.requestedBy))
            .where(and(eq(renewalRequests.id, requestId), eq(renewalRequests.authorizationId, authId)))
        : [];
      if (!row || !req) return null;
      const [s] = await tx.select({ legalName: agencySettings.legalName, mainPhone: agencySettings.mainPhone }).from(agencySettings);
      const { a, service, client, center } = row;
      await tx.insert(auditEvents).values(audit(c, "export", "authorization", authId, id, { renewalRequest: requestId, format: "pdf" }));
      const date = req.r.sentOn ?? (await today(tx));
      return {
        date,
        bytes: await renewalRequestPdf({
          agency: { name: s?.legalName ?? (await opts.agencyName(c)), phone: s?.mainPhone ?? null },
          art: await opts.art(c, tx),
          date,
          regionalCenter: center.name,
          coordinator: { name: client.coordinatorName, email: client.coordinatorEmail, phone: client.coordinatorPhone },
          client: { name: `${client.firstName} ${client.lastName}`, uci: client.uci },
          authorization: {
            number: a.number,
            service: service.name,
            serviceCode: codeOf(service),
            vendorNumber: service.vendorNumber,
            startDate: a.startDate,
            endDate: a.endDate,
            unitsAuthorized: a.unitsAuthorized,
            unitsUsed: a.unitsUsed,
            unitsPeriod: row.period,
          },
          unit: terms("en").unit[service.unit],
          ask: { units: req.r.units, startDate: req.r.startDate, endDate: req.r.endDate, reason: req.r.reason },
          requestedBy: req.by,
        }),
      };
    });
    if (!made) return fail(c, 404, "NOT_FOUND", NO_REQUEST);
    return c.body(made.bytes as Uint8Array<ArrayBuffer>, 200, {
      "content-type": "application/pdf",
      // The day only: never the client or the authorization.
      "content-disposition": `attachment; filename="renewal-request-${made.date}.pdf"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    });
  });

  return r;
}
