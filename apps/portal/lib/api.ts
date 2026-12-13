// Server-side calls to the Tendline API. The browser never calls the API
// directly: every request carries the agency's host forward as
// X-Forwarded-Host, so the API resolves the same agency the browser asked for
// (TEN-02), and carries the browser's sign-in cookie (PORTAL-01).
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { PATH_HEADER } from "@/lib/bare";
import { readerZone } from "@/lib/zone";
import { IDLE_OUT, SIGNED_OUT_IDLE, LANG_HEADER, TIME_ZONE_HEADER, type Branding } from "@tendline/contracts";
import { LANG_COOKIE } from "./lang-cookie";

export const API = process.env.TENDLINE_API_URL ?? "http://127.0.0.1:4000/api/v1";

/** Where a person goes when the API says they are not signed in. */
export const SIGN_IN_PATH = "/sign-in";

/** The address the browser asked for. Prefer X-Forwarded-Host: the ingress sets it. */
export async function requestHost(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-host")?.split(",")[0]?.trim() || h.get("host") || "";
}

/** Sign-in that comes back to the page asked for once done. */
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
  // D-26: the API shows and reads times on the reader's own clock.
  const zone = await readerZone();
  if (zone) out[TIME_ZONE_HEADER] = zone;
  // D-40: the language the person chose, so plan names and headings match the page. Without it the API uses their contact record's.
  const lang = (await cookies()).get(LANG_COOKIE)?.value;
  if (lang === "en" || lang === "es") out[LANG_HEADER] = lang;
  return out;
}

/** One API call, as it came back: no redirects. */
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
 * One API call for a signed-in page. A 401 sends the person to sign in; a 403
 * NO_ACCESS (their access ended) sends them to sign-in with a note.
 */
export async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await apiRaw(path, init);
  if (res.status === 401) redirect(await returning(SIGN_IN_PATH));
  if (res.status === 403) {
    const body = (await res.clone().json().catch(() => null)) as { error?: { code?: string } } | null;
    if (body?.error?.code === "NO_ACCESS") redirect(`${SIGN_IN_PATH}?ended=1`);
  }
  return res;
}

/** A signed-in page's data: the body, or null for a 404. Anything else is a fault. */
export async function apiJson<T>(path: string): Promise<T | null> {
  const res = await api(path);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

/** This request's agency brand, or null when no agency owns the address. Fetched once per request. */
export const getBranding = cache(async (): Promise<Branding | null> => {
  const res = await apiRaw("/branding");
  if (res.status === 404 || res.status === 423) return null;
  if (!res.ok) throw new Error(`GET /branding failed with ${res.status}`);
  return (await res.json()) as Branding;
});

/** TEN-06: the agency at this address when it is suspended: its name and language only. */
export const getPaused = cache(async (): Promise<{ displayName: string; defaultLanguage: string } | null> => {
  const res = await apiRaw("/branding");
  if (res.status !== 423) return null;
  return ((await res.json()) as { paused: { displayName: string; defaultLanguage: string } }).paused;
});
