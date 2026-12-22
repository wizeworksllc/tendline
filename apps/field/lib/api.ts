// Server-side calls to the Tendline API. The browser never calls the API
// directly: every request carries the agency's host forward as
// X-Forwarded-Host, so the API resolves the same tenant the browser asked for
// (TEN-02), and carries the browser's sign-in cookie (PLAT-01).
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { PATH_HEADER } from "@/lib/bare";
import { readerZone } from "@/lib/zone";
import { TIME_ZONE_HEADER, type AiStatus, type Branding, type ServiceLogLocationChoice } from "@tendline/contracts";

export const API = process.env.TENDLINE_API_URL ?? "http://127.0.0.1:4000/api/v1";

/** Where a person goes when the API says they are not signed in, or have no second step yet. */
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
  return from && from !== "/" ? `${to}?next=${encodeURIComponent(from)}` : to;
}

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
  return out;
}

/** One API call, as it came back: no redirects. For signed-out pages and the outbox. */
export async function apiRaw(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${API}${path}`, {
    ...init,
    cache: "no-store",
    headers: { "content-type": "application/json", ...(await forwardedHeaders()), ...init.headers },
  });
}

/**
 * One API call for a signed-in page. A 401 sends the person to sign in; a 403
 * MFA_REQUIRED sends them to turn on two-step sign-in. Any other answer comes back.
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

/** VISIT-13: whether this agency has the AI pack and a model. Asked once per request. */
export const getAiAvailable = cache(async (): Promise<boolean> => {
  const res = await apiRaw("/ai/status");
  return res.ok ? ((await res.json()) as AiStatus).available : false;
});

/** VISIT-26: where one of the person's visits took place, and the facilities to choose from. */
export async function getServiceLogLocation(visitId: string): Promise<ServiceLogLocationChoice> {
  const res = await api(`/visits/${visitId}/service-log/location`);
  if (!res.ok) throw new Error(`GET /visits/:id/service-log/location failed with ${res.status}`);
  return (await res.json()) as ServiceLogLocationChoice;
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
