// VISIT-06: the consultant app's offline queue. With no signal the phone keeps
// each check-in, check-out and note save, with the phone's clock at that moment.
// When it is back online it sends them here, in order. Each one is replayed
// through its own route, so every rule and check runs as it would have online,
// at the moment it happened on the server's clock. Each of those routes already
// takes a repeat as a no-op, so a batch sent twice is safe.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { Hono, type Context } from "hono";
import type { ApiError, SyncBatch, SyncItemResult } from "@tendline/contracts";
import { fail, UUID, type Env } from "./http.ts";
import { Invalid } from "./parse.ts";

/** The header a replayed request carries: this process's secret, then the moment the action happened. */
export const REPLAY_HEADER = "x-tendline-replay";
/** Items older than this are refused: the phone wipes its cache after 7 days without contact (hipaa-compliance.md). */
const MAX_AGE_DAYS = 7;
const MAX_ITEMS = 50;
/** Headers a replay carries on, so it resolves the same agency and person. */
const CARRIED = ["host", "x-forwarded-host", "x-tendline-dev-staff", "cookie", "authorization"]; // slop-ok: HTTP header names, not words for people

const ROUTES = {
  check_in: { method: "POST", path: (id: string) => `/visits/${id}/check-in` },
  check_out: { method: "POST", path: (id: string) => `/visits/${id}/check-out` },
  note: { method: "PUT", path: (id: string) => `/visits/${id}/note` },
  behavior: { method: "PUT", path: (id: string) => `/visits/${id}/behavior` },
  // GOAL-02: goal data, saved like behavior data.
  goals: { method: "PUT", path: (id: string) => `/visits/${id}/goals` },
  // D-170: the service log, written during the visit.
  log: { method: "PUT", path: (id: string) => `/visits/${id}/service-log/details` },
  // VISIT-10: a facility session; the item's visitId holds the session's ID.
  session_check_in: { method: "POST", path: (id: string) => `/facility-sessions/${id}/check-in` },
  session_check_out: { method: "POST", path: (id: string) => `/facility-sessions/${id}/check-out` },
} as const;

/** One secret per running API. Only a replay this process makes carries it. */
export function replaySecret(): string {
  return randomBytes(24).toString("hex");
}

/** The moment a replayed action happened, on the server's clock; null for an ordinary request. */
export function replayedAt(c: Context, secret: string): Date | null {
  const raw = c.req.header(REPLAY_HEADER);
  if (!raw) return null;
  const [given, at] = raw.split(" ");
  const a = Buffer.from(given ?? "");
  const b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const when = new Date(at ?? "");
  return Number.isNaN(when.getTime()) ? null : when;
}

function parseBatch(raw: unknown): SyncBatch {
  if (!raw || typeof raw !== "object") throw new Invalid("The batch could not be read");
  const b = raw as Record<string, unknown>;
  const deviceNow = typeof b.deviceNow === "string" ? b.deviceNow : "";
  if (Number.isNaN(new Date(deviceNow).getTime())) throw new Invalid("The phone's time could not be read");
  if (!Array.isArray(b.items) || b.items.length === 0) throw new Invalid("Send at least one item");
  if (b.items.length > MAX_ITEMS) throw new Invalid(`Send at most ${MAX_ITEMS} items at a time`);
  const items = b.items.map((x: unknown, i) => {
    const it = (x ?? {}) as Record<string, unknown>;
    const kind = it.kind as keyof typeof ROUTES;
    if (typeof it.id !== "string" || !UUID.test(it.id)) throw new Invalid(`Item ${i + 1}: its ID could not be read`);
    if (!(kind in ROUTES)) throw new Invalid(`Item ${i + 1}: unknown kind`);
    if (typeof it.visitId !== "string" || !UUID.test(it.visitId)) throw new Invalid(`Item ${i + 1}: its visit could not be read`);
    if (typeof it.at !== "string" || Number.isNaN(new Date(it.at).getTime())) throw new Invalid(`Item ${i + 1}: its time could not be read`);
    if (!it.body || typeof it.body !== "object") throw new Invalid(`Item ${i + 1}: it has nothing to send`);
    return { id: it.id, kind, visitId: it.visitId, at: it.at, body: it.body as object };
  });
  return { deviceNow, items };
}

/**
 * POST /sync/batch. The phone's clock error is the gap between its time now and
 * the server's; each item's time is moved by that gap. Items run in order and
 * stop at the first one the server could not finish, so nothing is applied out
 * of order: that one and the rest come back as "later".
 */
export function syncRoutes(app: () => Hono<Env>, secret: string) {
  const r = new Hono<Env>();
  r.post("/sync/batch", async (c) => {
    if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to send what was saved on this phone");
    const batch = parseBatch(await c.req.json().catch(() => null));
    const now = Date.now();
    const skew = now - new Date(batch.deviceNow).getTime();
    const carried: Record<string, string> = {};
    for (const h of CARRIED) {
      const v = c.req.header(h);
      if (v) carried[h] = v;
    }

    const results: SyncItemResult[] = [];
    let stopped = false;
    for (const item of batch.items) {
      if (stopped) {
        results.push({ id: item.id, status: "later", error: null, code: null });
        continue;
      }
      const at = new Date(new Date(item.at).getTime() + skew);
      if (at.getTime() > now + 60_000) {
        results.push({ id: item.id, status: "refused", error: "Its time is after the phone's time now", code: "FUTURE_TIME" });
        continue;
      }
      if (now - at.getTime() > MAX_AGE_DAYS * 86_400_000) {
        results.push({ id: item.id, status: "refused", error: `It is more than ${MAX_AGE_DAYS} days old. Tell the office what happened`, code: "TOO_OLD" });
        continue;
      }
      const route = ROUTES[item.kind];
      const res = await app().request(`/api/v1${route.path(item.visitId)}`, {
        method: route.method,
        headers: { ...carried, "content-type": "application/json", [REPLAY_HEADER]: `${secret} ${at.toISOString()}` },
        body: JSON.stringify(item.body),
      });
      if (res.ok) results.push({ id: item.id, status: "sent", error: null, code: null });
      else if (res.status === 400 || res.status === 404) {
        const body = res.status === 404 ? null : ((await res.json()) as ApiError).error;
        results.push({
          id: item.id,
          status: "refused",
          error: body ? body.message : "This visit is no longer yours, or was removed",
          code: body ? body.code : "NOT_FOUND",
        });
      } else {
        stopped = true;
        results.push({ id: item.id, status: "later", error: null, code: null });
      }
    }
    return c.json({ results });
  });
  return r;
}
