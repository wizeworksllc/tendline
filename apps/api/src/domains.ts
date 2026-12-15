// TEN-02, TEN-06: an agency's own web addresses. The DNS records to add, the
// check that proves the agency holds an address, and the Owner's routes on
// Settings: Domains. The console (platform.ts) uses the same records and check.
//
// An address answers only once it is verified (0104). Verifying needs both:
//   - a TXT record at _tendline.<host> with the address's own token, which
//     only someone who controls the domain's DNS can add; and
//   - a CNAME to the edge (or, for a bare domain, an A record to its address).
// The token is what stops an agency claiming a domain someone else already
// points at Tendline.
import { resolve4, resolveCname, resolveTxt } from "node:dns/promises";
import { Hono, type Context } from "hono";
import {
  addAgencyDomain,
  agencyDomains,
  auditEvents,
  domainHeldElsewhere,
  getMailBranding,
  normalizeHost,
  recordAgencyDomainCheck,
  removeAgencyDomain,
  withTenant,
  type AgencyDomainRow,
  type Db,
} from "@tendline/db";
import type { EmailAdapter } from "@tendline/adapter-email";
import { domainSteps, mailBrand, mailLanguage, sendMail } from "@tendline/mail";
import {
  OWNER_DOMAIN_KINDS,
  type DomainKind,
  type DomainProblem,
  type DomainRecord,
  type DomainSetupRow,
  type DomainState,
  type DomainsPage,
} from "@tendline/contracts";
import { sql } from "drizzle-orm";
import { audit } from "./audit.ts";
import { fail, pgCode, UUID, zoneOf, type Env } from "./http.ts";
import { Invalid } from "./parse.ts";

/** The three lookups a check makes. Tests give their own answers. */
export interface DnsLookup {
  txt(name: string): Promise<string[]>;
  cname(name: string): Promise<string[]>;
  a(name: string): Promise<string[]>;
}

/** "No such record" is an empty answer; any other DNS failure (a timeout) is an error. */
const none = (e: unknown): string[] => {
  const code = (e as { code?: string }).code;
  if (code === "ENOTFOUND" || code === "ENODATA") return [];
  throw e;
};

export const systemDns: DnsLookup = {
  txt: (name) => resolveTxt(name).then((rows) => rows.map((parts) => parts.join("")), none),
  cname: (name) => resolveCname(name).then((names) => names.map(normalizeHost), none),
  a: (name) => resolve4(name).catch(none),
};

export const HOST = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOKEN_PREFIX = "tendline-verify=";
const OWN_LABEL = "_tendline";

/** Where agency addresses point: the edge's name, and its IPv4 addresses for a bare domain's A record. */
export interface Edge {
  host: string;
  ips: string[];
}

const EDGE_TTL_MS = 10 * 60_000;
let edgeCache: { key: string; at: number; edge: Edge } | null = null;

/** The edge from EDGE_HOST, its addresses looked up and kept 10 minutes. Null when the server has none. */
export async function edgeOf(edgeHost: string | undefined, dns: DnsLookup): Promise<Edge | null> {
  if (!edgeHost) return null;
  const host = normalizeHost(edgeHost);
  if (edgeCache && edgeCache.key === host && Date.now() - edgeCache.at < EDGE_TTL_MS && dns === systemDns) return edgeCache.edge;
  const edge = { host, ips: await dns.a(host) };
  if (dns === systemDns) edgeCache = { key: host, at: Date.now(), edge };
  return edge;
}

/**
 * TEN-02, MKT-01: Tendline's own domain, from the console's address
 * (console.dev.tendline.app gives tendline.app, console.localhost gives
 * localhost). Every name under it is Tendline's to hand out.
 */
export function platformApex(consoleHost: string | null): string | null {
  if (!consoleHost) return null;
  const site = normalizeHost(consoleHost).replace(/^console\./, "");
  const labels = site.split(".");
  return labels.length > 2 ? labels.slice(-2).join(".") : site;
}

export const underApex = (host: string, apex: string | null) => !!apex && (host === apex || host.endsWith(`.${apex}`));

/** A bare domain (youragency.org) can't hold a CNAME, so it gets an A record. Two labels is taken to mean bare. */
const isBare = (host: string) => host.split(".").length <= 2;

/** The records an agency adds for this address: one that routes it, one that proves it is theirs. */
export function domainRecords(host: string, token: string, edge: Edge | null): DomainRecord[] {
  if (!edge) return [];
  const labels = host.split(".");
  const sub = isBare(host) ? "" : labels.slice(0, -2).join(".");
  const own: DomainRecord = { type: "TXT", purpose: "own", name: sub ? `${OWN_LABEL}.${sub}` : OWN_LABEL, fqdn: `${OWN_LABEL}.${host}`, value: `${TOKEN_PREFIX}${token}` };
  if (!sub) return edge.ips[0] ? [{ type: "A", purpose: "route", name: "@", fqdn: host, value: edge.ips[0] }, own] : [own];
  return [{ type: "CNAME", purpose: "route", name: sub, fqdn: host, value: edge.host }, own];
}

export interface CheckResult {
  state: DomainState;
  problems: { code: DomainProblem; found: string | null }[];
}

/**
 * Looks the address up. Connected when the TXT record holds this address's
 * token and the address points at the edge. A record with another value is
 * something to fix ("wrong"); a record not there yet is still "waiting".
 */
export async function checkDns(host: string, token: string, edge: Edge | null, dns: DnsLookup): Promise<CheckResult> {
  if (!edge) return { state: "wrong", problems: [{ code: "no_edge", found: null }] };
  const problems: CheckResult["problems"] = [];
  const [txt, cname] = await Promise.all([dns.txt(`${OWN_LABEL}.${host}`), dns.cname(host)]);
  const want = `${TOKEN_PREFIX}${token}`;
  if (!txt.includes(want)) {
    const other = txt.find((v) => v.startsWith(TOKEN_PREFIX));
    problems.push(other ? { code: "token_other", found: other } : { code: "token_missing", found: null });
  }
  const targets = cname.map(normalizeHost);
  if (!targets.includes(edge.host)) {
    if (targets.length) problems.push({ code: "pointer_other", found: targets[0]! });
    else {
      const ips = await dns.a(host);
      if (!ips.some((ip) => edge.ips.includes(ip))) problems.push(ips.length ? { code: "pointer_other", found: ips.join(", ") } : { code: "pointer_missing", found: null });
    }
  }
  const state: DomainState = problems.some((p) => p.code.endsWith("_other")) ? "wrong" : problems.length ? "waiting" : "connected";
  return { state, problems };
}

/** An address Tendline made itself (under its own domain, or .localhost) needs no records. */
const madeByTendline = (host: string, apex: string | null) => host.endsWith(".localhost") || underApex(host, apex);

/** One address as both pages show it. */
export function setupRow(
  d: Pick<AgencyDomainRow, "id" | "host" | "kind" | "isPrimary" | "verifiedAt" | "verifyToken" | "checkedAt" | "checkState" | "checkProblems">,
  edge: Edge | null,
  apex: string | null,
): DomainSetupRow {
  const verified = d.verifiedAt !== null;
  return {
    id: d.id,
    host: d.host,
    kind: d.kind as DomainKind,
    isPrimary: d.isPrimary,
    verifiedAt: d.verifiedAt ? d.verifiedAt.toISOString() : null,
    state: verified ? "connected" : (d.checkState ?? "waiting"),
    problems: verified ? [] : (d.checkProblems as CheckResult["problems"]),
    records: madeByTendline(d.host, apex) ? [] : domainRecords(d.host, d.verifyToken, edge),
    byTendline: madeByTendline(d.host, apex),
    checkedAt: d.checkedAt ? d.checkedAt.toISOString() : null,
  };
}

/** The address as typed: lowercase, no scheme, no path, no trailing dot. */
export const cleanHost = (raw: unknown) =>
  normalizeHost(
    String(raw ?? "")
      .trim()
      .replace(/^[a-z]+:\/\//i, "")
      .replace(/\/.*$/, ""),
  );

/** At most this many "Send to IT" emails for one address in an hour. */
const SENDS_PER_HOUR = 5;

export interface DomainRouteOptions {
  consoleHost: string | null;
  edgeHost: string | undefined;
  dns: DnsLookup;
  email: EmailAdapter;
  hostOf: (c: Context) => string;
}

/** TEN-02: Settings: Domains. Every staff role that reads settings sees the list; the Owner alone changes it (access.ts). */
export function domainRoutes(db: Db, opts: DomainRouteOptions) {
  const r = new Hono<Env>();
  const apex = platformApex(opts.consoleHost);
  const log = (c: Context<Env>, action: "create" | "update" | "share", id: string, detail: Record<string, unknown>) =>
    withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, (tx) =>
      tx.insert(auditEvents).values(audit(c, action, "agency_domain", id, null, detail)),
    );
  const list = async (c: Context<Env>): Promise<DomainsPage> => {
    const [rows, edge] = await Promise.all([agencyDomains(db, c.var.tenantId), edgeOf(opts.edgeHost, opts.dns)]);
    return { domains: rows.map((d) => setupRow(d, edge, apex)) };
  };
  const one = async (c: Context<Env>, id: string) => (UUID.test(id) ? ((await agencyDomains(db, c.var.tenantId)).find((d) => d.id === id) ?? null) : null);

  r.get("/domains", async (c) => c.json(await list(c)));

  r.post("/domains", async (c) => {
    const raw = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const host = cleanHost(raw.host);
    const kind = raw.kind as DomainKind;
    if (!HOST.test(host)) throw new Invalid("Type an address such as app.youragency.org");
    if (!(OWNER_DOMAIN_KINDS as readonly string[]).includes(kind)) throw new Invalid("Choose which app the address opens");
    if (underApex(host, apex) || host.endsWith(".localhost")) throw new Invalid(`Addresses ending in ${apex ?? "localhost"} are Tendline's own. Type your agency's own address`);
    // Neutral on purpose: it never says whether, or which, other agency holds it.
    if (await domainHeldElsewhere(db, c.var.tenantId, host)) throw new Invalid("That address can't be added here. If it is yours, contact Tendline support");
    let id: string;
    try {
      id = await addAgencyDomain(db, c.var.tenantId, host, kind);
    } catch (e) {
      if (pgCode(e) === "23505") throw new Invalid("You already added that address");
      throw e;
    }
    await log(c, "create", id, { host, domainKind: kind });
    return c.json({ id, ...(await list(c)) }, 201);
  });

  // Checked by the page every 30 seconds and by "Check now". Only a check the Owner asked for, or one that connects the address, goes in the audit log.
  r.post("/domains/:id/check", async (c) => {
    const d = await one(c, c.req.param("id"));
    if (!d) return fail(c, 404, "NOT_FOUND", "Not found");
    const manual = ((await c.req.json().catch(() => ({}))) as { manual?: unknown }).manual === true;
    const edge = await edgeOf(opts.edgeHost, opts.dns);
    if (!d.verifiedAt) {
      const held = await domainHeldElsewhere(db, c.var.tenantId, d.host);
      let result: CheckResult = held ? { state: "wrong", problems: [{ code: "taken", found: null }] } : await checkDns(d.host, d.verifyToken, edge, opts.dns);
      let connected = false;
      try {
        connected = await recordAgencyDomainCheck(db, c.var.tenantId, d.id, result.state, result.problems);
      } catch (e) {
        // Another agency verified the same address a moment ago.
        if (pgCode(e) !== "23505") throw e;
        result = { state: "wrong", problems: [{ code: "taken", found: null }] };
        await recordAgencyDomainCheck(db, c.var.tenantId, d.id, result.state, result.problems);
      }
      if (manual || connected) await log(c, "update", d.id, { event: "checked", host: d.host, state: result.state });
    } else if (manual) {
      await log(c, "update", d.id, { event: "checked", host: d.host, state: "connected" });
    }
    const fresh = await one(c, d.id);
    return c.json(setupRow(fresh!, edge, apex));
  });

  r.post("/domains/:id/send", async (c) => {
    const d = await one(c, c.req.param("id"));
    if (!d) return fail(c, 404, "NOT_FOUND", "Not found");
    const to = String(((await c.req.json().catch(() => ({}))) as { email?: unknown }).email ?? "").trim().toLowerCase();
    if (!EMAIL.test(to) || to.length > 254) throw new Invalid("Type their email address, like it@youragency.org");
    const [sent] = await withTenant(db, { tenantId: c.var.tenantId }, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from app.audit_events
        where entity = 'agency_domain' and entity_id = ${d.id}::uuid and action = 'share' and at > now() - interval '1 hour'`),
    );
    if (sent!.n >= SENDS_PER_HOUR) return fail(c, 429, "TOO_MANY", `The steps for this address were sent ${SENDS_PER_HOUR} times in the last hour. Try again later`);
    const records = setupRow(d, await edgeOf(opts.edgeHost, opts.dns), apex).records;
    if (!records.length) throw new Invalid("This address needs no records");
    const branding = await getMailBranding(db, opts.hostOf(c));
    if (!branding) throw new Error("No agency answers at this request's address");
    await sendMail(opts.email, domainSteps, { agency: branding.displayName, host: d.host, records }, { to, brand: mailBrand(branding), language: mailLanguage(branding.defaultLanguage) });
    await log(c, "share", d.id, { event: "sent", host: d.host, to });
    return c.body(null, 204);
  });

  r.delete("/domains/:id", async (c) => {
    const d = await one(c, c.req.param("id"));
    if (!d) return fail(c, 404, "NOT_FOUND", "Not found");
    // An address Tendline made is the one staff, consultants and families already use: only Tendline takes it away.
    if (madeByTendline(d.host, apex)) return fail(c, 403, "TENDLINE_ADDRESS", "Tendline looks after this address. Ask Tendline support to change it");
    try {
      await removeAgencyDomain(db, c.var.tenantId, d.id);
    } catch (e) {
      if (pgCode(e) === "23514") throw new Invalid("The agency keeps at least one working staff app address. Add and connect another first");
      throw e;
    }
    await log(c, "update", d.id, { event: "removed", host: d.host, domainKind: d.kind });
    return c.json(await list(c));
  });

  return r;
}
