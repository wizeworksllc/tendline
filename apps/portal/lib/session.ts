// Who is signed in to the portal (PORTAL-01).
import { cache } from "react";
import type { PortalMe } from "@tendline/contracts";
import { apiJson, apiRaw } from "./api";

/** The signed-in person, or null when nobody is. Asked once per request. */
export const currentPerson = cache(async (): Promise<PortalMe | null> => {
  const res = await apiRaw("/portal/me");
  return res.ok ? ((await res.json()) as PortalMe) : null;
});

/** For a signed-in page: the person, or off to sign in. */
export const signedIn = cache(async (): Promise<PortalMe> => (await apiJson<PortalMe>("/portal/me"))!);
