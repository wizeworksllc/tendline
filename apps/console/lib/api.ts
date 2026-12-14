// Server-side calls to the Tendline API (D-32). The browser never calls the
// API directly from the console: every request carries the console's own host
// forward as X-Forwarded-Host, so the API knows it is the console asking, and
// carries the operator's sign-in cookie.
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { PATH_HEADER } from "@/lib/bare";
import { readerZone } from "@/lib/zone";
import { IDLE_OUT, SIGNED_OUT_IDLE, TIME_ZONE_HEADER, type Operator } from "@tendline/contracts";

export const API = process.env.TENDLINE_API_URL ?? "http://127.0.0.1:4000/api/v1";

export const SIGN_IN_PATH = "/sign-in";
export const TWO_STEP_PATH = "/two-step";

/** The address the browser asked for. Prefer X-Forwarded-Host: the ingress sets it. */
export async function requestHost(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-host")?.split(",")[0]?.trim() || h.get("host") || "";
}

/** A sign-in or two-step address that comes back to the page asked for once done. */
export async function returning(to: string): Promise<string> {
  const from = (await headers()).get(PATH_HEADER);
  const q = new URLSearchParams();
  // PLAT-01: after the idle limit, the sign-in page says why.
  if (to === SIGN_IN_PATH && idleEnded().seen) q.set("out", IDLE_OUT);
  if (from && from !== "/") q.set("next", from);
  return q.size ? `${to}?${q}` : to;
}

/** PLAT-01: set when an API call in this request answered SIGNED_OUT_IDLE. */
const idleEnded = cache(() => ({ seen: false }));

/** The headers every call to the API carries from the browser's request. */
async function forwardedHeaders(): Promise<Record<string, string>> {
  const h = await headers();
  const out: Record<string, string> = { "x-forwarded-host": await requestHost() };
  const cookie = h.get("cookie");
  if (cookie) out.cookie = cookie;
  const agent = h.get("user-agent");
  if (agent) out["user-agent"] = agent;
  const from = h.get("x-forwarded-for");
  if (from) out["x-forwarded-for"] = from;
  // D-26: the API shows times on the reader's own clock.
  const zone = await readerZone();
  if (zone) out[TIME_ZONE_HEADER] = zone;
  return out;
}

/** One API call, as it came back: no redirects. For the pages that work signed out. */
export async function apiRaw(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    cache: "no-store",
    headers: { "content-type": "application/json", ...(await forwardedHeaders()), ...init.headers },
  });
  if (res.status === 401) {
    const body = (await res.clone().json().catch(() => null)) as { error?: { code?: string } } | null;
    if (body?.error?.code === SIGNED_OUT_IDLE) idleEnded().seen = true;
  }
  return res;
}

/**
 * One API call for a signed-in page. A 401 sends the operator to sign in; a
 * 403 MFA_REQUIRED sends them to turn on two-step sign-in. Any other answer comes back.
 */
export async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await apiRaw(path, init);
  if (res.status === 401) redirect(await returning(SIGN_IN_PATH));
  if (res.status === 403) {
    const body = (await res.clone().json().catch(() => null)) as { error?: { code?: string } } | null;
    if (body?.error?.code === "MFA_REQUIRED") redirect(await returning(TWO_STEP_PATH));
  }
  return res;
}

/** GET a page's data. Anything but 200 or 404 goes to the error page. */
export async function getJson<T>(path: string): Promise<T | null> {
  const res = await api(path);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

/** The signed-in operator, or null when nobody is, or two-step sign-in is still off. Asked once per request. */
export const currentOperator = cache(async (): Promise<Operator | null> => {
  const res = await apiRaw("/platform/me");
  return res.ok ? ((await res.json()) as Operator) : null;
});
