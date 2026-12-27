import { cache } from "react";
import type { CenterAuthorizations, CenterInvoices, CenterPage, CenterWorkList, RegionalCenterDetail, RegionalCenterSummary, VendorServiceList, VendorServiceRow } from "@tendline/contracts";
import { api } from "@/lib/api";

/** Every Regional Center of this agency. Fetched once per request. */
export const listRegionalCenters = cache(async (): Promise<RegionalCenterSummary[]> => {
  const res = await api("/settings/regional-centers");
  if (!res.ok) throw new Error(`GET /settings/regional-centers failed with ${res.status}`);
  return ((await res.json()) as { items: RegionalCenterSummary[] }).items;
});

/** One center with its services and rates, or null when this agency has none with that ID. */
export const getRegionalCenter = cache(async (id: string): Promise<RegionalCenterDetail | null> => {
  const res = await api(`/settings/regional-centers/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /settings/regional-centers/:id failed with ${res.status}`);
  return (await res.json()) as RegionalCenterDetail;
});

/** D-147: every service at every Regional Center, for the Services page. */
export async function listServices(): Promise<VendorServiceRow[]> {
  const res = await api("/settings/vendor-services");
  if (!res.ok) throw new Error(`GET /settings/vendor-services failed with ${res.status}`);
  return ((await res.json()) as VendorServiceList).items;
}

/** D-114: the centers with what each still needs, for the Regional Centers page. */
export async function getCenters(): Promise<CenterWorkList> {
  const res = await api("/centers");
  if (!res.ok) throw new Error(`GET /centers failed with ${res.status}`);
  return (await res.json()) as CenterWorkList;
}

/** D-114: one center for its own page, or null when this agency has none with that ID. Asked once: its frame and its tab both read it. */
export const getCenterPage = cache(async (id: string): Promise<CenterPage | null> => {
  const res = await api(`/centers/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /centers/:id failed with ${res.status}`);
  return (await res.json()) as CenterPage;
});

/** D-161: the whole list behind a center's tab, or null when this agency has no such center. */
async function listOf<T>(id: string, list: "authorizations" | "invoices"): Promise<T | null> {
  const res = await api(`/centers/${encodeURIComponent(id)}/${list}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /centers/:id/${list} failed with ${res.status}`);
  return (await res.json()) as T;
}
export const getCenterAuthorizations = (id: string) => listOf<CenterAuthorizations>(id, "authorizations");
export const getCenterInvoices = (id: string) => listOf<CenterInvoices>(id, "invoices");
