// Server-side calls to the Tendline API's public routes. The browser never
// calls the API directly: every request carries the agency's host forward as
// X-Forwarded-Host, so the API resolves the same tenant the browser asked for
// (TEN-02), and the sender's address, so the API can limit how often one
// sender sends.
import { headers } from "next/headers";
import { cache } from "react";
import { TIME_ZONE_HEADER, type Branding, type PublicSite } from "@tendline/contracts";
import { dialable } from "@/lib/format";
import { readerZone } from "@/lib/zone";

const API = process.env.TENDLINE_API_URL ?? "http://127.0.0.1:4000/api/v1";

export async function requestHost(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-host")?.split(",")[0]?.trim() || h.get("host") || "";
}

async function sender(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}

export async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const host = await requestHost();
  const from = await sender();
  const zone = await readerZone();
  return fetch(`${API}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "x-forwarded-host": host,
      ...(from && { "x-forwarded-for": from }),
      // D-26: the API shows times on the reader's own clock.
      ...(zone && { [TIME_ZONE_HEADER]: zone }),
      ...init.headers,
    },
  });
}

/** This request's agency brand, or null when no agency owns the address. Fetched once per request. */
export const getBranding = cache(async (): Promise<Branding | null> => {
  const res = await api("/branding");
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /branding failed with ${res.status}`);
  const branding = (await res.json()) as Branding;
  // WEB-02: a placeholder number is never printed, linked or put in a legal page.
  return { ...branding, crisisLineNumber: dialable(branding.crisisLineNumber), supportPhone: dialable(branding.supportPhone) };
});

/** What the website shows, from the agency's settings. Fetched once per request. */
export const getSite = cache(async (): Promise<PublicSite> => {
  const res = await api("/public/site");
  if (!res.ok) throw new Error(`GET /public/site failed with ${res.status}`);
  const site = (await res.json()) as PublicSite;
  return { ...site, mainPhone: dialable(site.mainPhone) };
});
