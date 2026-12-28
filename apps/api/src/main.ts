import { serve } from "@hono/node-server";
import { connect, endIdleSessions, placementFromEnv, usePlacement } from "@tendline/db";
import { routingFromEnv } from "@tendline/adapter-routing";
import { geocodingFromEnv } from "@tendline/adapter-geocoding";
import { storageFromEnv } from "@tendline/adapter-storage";
import { emailFromEnv } from "@tendline/adapter-email";
import { smsFromEnv } from "@tendline/adapter-sms";
import { modelFromEnv } from "@tendline/adapter-model";
import { payrollFromEnv } from "@tendline/adapter-payroll";
import { telephonyFromEnv } from "@tendline/adapter-telephony";
import { calendarFromEnv } from "@tendline/adapter-calendar";
import { createAuth } from "@tendline/auth";
import { idleMinutesFrom } from "@tendline/contracts";
import { recordError } from "@tendline/telemetry";
import { createApp } from "./app.ts";
import { createEdgeApp } from "./edge.ts";
import { endIdleSupport } from "./support.ts";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const devNoAuth = process.env.TENDLINE_DEV_NO_AUTH === "1";
if (devNoAuth && process.env.NODE_ENV === "production") {
  throw new Error("TENDLINE_DEV_NO_AUTH must never be set in production");
}

const secret = process.env.BETTER_AUTH_SECRET ?? "";
if (secret.length < 32 && process.env.NODE_ENV === "production") throw new Error("BETTER_AUTH_SECRET must be at least 32 characters");

const { db } = connect(url);
// TEN-09: each agency's data in its own place; dedicated databases from TENANT_DATABASE_URL_<REF>.
usePlacement(db, placementFromEnv(db));
const trustForwardedHost = process.env.TRUST_FORWARDED_HOST === "1";
const email = emailFromEnv(process.env);
const auth = createAuth({
  db,
  email,
  secret,
  allowedHosts: (process.env.AUTH_ALLOWED_HOSTS ?? "*.localhost,*.localhost:*,localhost").split(",").map((h) => h.trim()),
  hostOf: (h) => (trustForwardedHost ? h.get("x-forwarded-host") : null) ?? h.get("host") ?? "",
  trustProxyHeaders: trustForwardedHost,
  secureCookies: process.env.NODE_ENV === "production",
  consoleHost: process.env.CONSOLE_HOST ?? null,
  // PLAT-01: sign-in emails go out after the answer; a failed one is counted, never shown to the asker.
  background: (task) => void task.catch((e: unknown) => recordError(e, "auth.email")),
});
/** PLAT-01: a sign-in text goes out after the answer, as an emailed code does. */
const background = (task: Promise<unknown>) => void task.catch((e: unknown) => recordError(e, "auth.text"));
// PLAT-01, D-61: 15 minutes unless IDLE_MINUTES says otherwise; over 15 only on dev. A wrong value stops the API here.
const idleMinutes = idleMinutesFrom(process.env);
const app = createApp({
  db,
  devNoAuth,
  trustForwardedHost,
  routing: routingFromEnv(process.env),
  geocoding: geocodingFromEnv(process.env),
  storage: storageFromEnv(process.env),
  email,
  sms: smsFromEnv(process.env),
  model: modelFromEnv(process.env),
  payroll: payrollFromEnv(process.env),
  telephony: telephonyFromEnv(process.env),
  calendar: calendarFromEnv(process.env),
  calendarStateSecret: secret || undefined,
  auth,
  background,
  portalOrigin: process.env.PORTAL_ORIGIN,
  consoleHost: process.env.CONSOLE_HOST ?? null,
  edgeHost: process.env.EDGE_HOST,
  staffOrigin: process.env.STAFF_APP_ORIGIN,
  fieldOrigin: process.env.FIELD_APP_ORIGIN,
  siteOrigin: process.env.SITE_ORIGIN,
  walkthroughEmail: process.env.WALKTHROUGH_EMAIL ?? null,
  environment: process.env.TENDLINE_ENV ?? (process.env.NODE_ENV === "production" ? "prod" : undefined),
  requireMfa: process.env.AUTH_REQUIRE_MFA !== "0" || process.env.NODE_ENV === "production",
  idleMinutes,
});
const port = Number(process.env.API_PORT ?? 4000);
// Loopback on a laptop; 0.0.0.0 in a cluster, where the pod's own address is
// how the front apps and Caddy reach it (deploy/k8s).
const hostname = process.env.API_HOST ?? "127.0.0.1";

serve({ fetch: app.fetch, port, hostname }, () => {
  // A startup line for the person at the terminal, not a log event: no request data.
  process.stdout.write(`api listening on http://${hostname}:${port}/api/v1${devNoAuth ? "  (DEV: no sign-in)" : ""}
`);
});

// PLAT-01, PLAT-03 (D-166): a session nobody came back to asks for nothing, so every minute the API ends those itself
// and logs them. Each is logged once, however many copies of the API run.
setInterval(() => {
  Promise.all([endIdleSessions(db, idleMinutes), endIdleSupport(db, idleMinutes + 1)]).catch((e: unknown) => recordError(e, "auth.idle"));
}, 60_000).unref();

// TEN-02: the edge's certificate check and app lookup, on their own port. In a
// cluster a NetworkPolicy opens it to Caddy only.
const internalPort = Number(process.env.INTERNAL_PORT ?? 4001);
serve({ fetch: createEdgeApp({ db }).fetch, port: internalPort, hostname }, () => {
  process.stdout.write(`edge checks on http://${hostname}:${internalPort}
`);
});
