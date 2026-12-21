// Server-side calls to the Tendline API. The browser never calls the API
// directly from this app: every request carries the agency's host forward as
// X-Forwarded-Host, so the API resolves the same tenant the browser asked for
// (TEN-02), and carries the browser's sign-in cookie (PLAT-01).
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { PATH_HEADER } from "@/lib/bare";
import { readerZone } from "@/lib/zone";
import { SUPPORT_COOKIE_NAME } from "@/lib/support-cookie";
import { IDLE_OUT, SIGNED_OUT_IDLE, TIME_ZONE_HEADER, type AiStatus, type Branding, type MyPreferences, type NavCounts, type PinnedClientRow, type TenantFlag } from "@tendline/contracts";

export const API = process.env.TENDLINE_API_URL ?? "http://127.0.0.1:4000/api/v1";

/** Where a person goes when the API says they are not signed in, or have no second step yet. */
export const SIGN_IN_PATH = "/sign-in";
export const TWO_STEP_PATH = "/two-step";
export const NO_ACCESS_PATH = "/no-access";
/** TEN-10: where support access goes when it has ended. */
export const SUPPORT_PATH = "/support";

/**
 * The address the browser asked for. Prefer X-Forwarded-Host: the ingress sets
 * it, and so does Next.js when it renders the page a server action redirects to
 * through its own internal request, whose Host is the server's own address.
 */
export async function requestHost(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-host")?.split(",")[0]?.trim() || h.get("host") || "";
}

/** A sign-in or two-step address that comes back to the page asked for once done. */
export async function returning(to: string): Promise<string> {
  const from = (await headers()).get(PATH_HEADER);
  const q = new URLSearchParams();
  // PLAT-01: after the idle limit, the sign-in page says why.
  if (to === SIGN_IN_PATH && idleEnded().seen) {
    // TEN-10: support access that ended goes to the support page, which says to open the agency again from the console.
    if ((await cookies()).has(SUPPORT_COOKIE_NAME)) return `${SUPPORT_PATH}?out=${IDLE_OUT}`;
    q.set("out", IDLE_OUT);
  }
  if (from && from !== "/") q.set("next", from);
  return q.size ? `${to}?${q}` : to;
}

/** PLAT-01: set when an API call in this request answered SIGNED_OUT_IDLE. */
const idleEnded = cache(() => ({ seen: false }));

/** The headers every call to the API carries from the browser's request. */
export async function forwardedHeaders(): Promise<Record<string, string>> {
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
 * One API call for a signed-in page. A 401 sends the person to sign in; a 403
 * MFA_REQUIRED sends them to turn on two-step sign-in. Any other answer comes back.
 */
export async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await apiRaw(path, init);
  if (res.status === 401) redirect(await returning(SIGN_IN_PATH));
  if (res.status === 403) {
    const body = (await res.clone().json().catch(() => null)) as { error?: { code?: string } } | null;
    if (body?.error?.code === "MFA_REQUIRED") redirect(await returning(TWO_STEP_PATH));
    // PLAT-01: a page this person's roles can't see says so, rather than failing to load.
    if (body?.error?.code === "FORBIDDEN") redirect(NO_ACCESS_PATH);
  }
  return res;
}

/** CLIENT-08, REF-08: whether this agency has the AI pack and a model. Asked once per request. */
export const getAiAvailable = cache(async (): Promise<boolean> => {
  const res = await apiRaw("/ai/status");
  return res.ok ? ((await res.json()) as AiStatus).available : false;
});

/** CAL-01: the agency's switches the settings menu follows. The calendar pages answer 404 while calendar_sync is off. Asked once per request. */
export const getSwitchedOn = cache(async (): Promise<TenantFlag[]> => ((await apiRaw("/me/calendar")).ok ? ["calendar_sync"] : []));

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

/** The sidebar badges. A failure shows no badges rather than breaking every page. */
export async function getNavCounts(): Promise<NavCounts> {
  try {
    const res = await apiRaw("/me/nav-counts?app=staff");
    return res.ok ? ((await res.json()) as NavCounts) : {};
    // slop-ok: the badges are a hint; every page must still load when the API is down.
  } catch {
    return {};
  }
}

const NO_PREFERENCES: MyPreferences = { sidebarCollapsed: null, showPinned: true, language: null, titleForm: "neutral" };

/** NAV-05: the person's saved sidebar choices. The defaults when the API can't answer. */
export const getPreferences = cache(async (): Promise<MyPreferences> => {
  try {
    const res = await apiRaw("/me/preferences");
    return res.ok ? ((await res.json()) as MyPreferences) : NO_PREFERENCES;
    // slop-ok: the sidebar must still draw when the API is down.
  } catch {
    return NO_PREFERENCES;
  }
});

/** NAV-08: the person's pinned clients, oldest first. None when the API can't answer. */
export const getPins = cache(async (): Promise<PinnedClientRow[]> => {
  try {
    const res = await apiRaw("/me/pins");
    return res.ok ? ((await res.json()) as PinnedClientRow[]) : [];
    // slop-ok: pins are a shortcut; every page must still load when the API is down.
  } catch {
    return [];
  }
});
