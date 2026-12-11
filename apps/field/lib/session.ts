// Who is signed in to the consultant app (PLAT-01).
import { cache } from "react";
import type { Me } from "@tendline/contracts";
import { api, apiRaw } from "./api";

/** The signed-in person, or null when nobody is (or two-step is not on yet). Asked once per request. */
export const currentUser = cache(async (): Promise<Me | null> => {
  const res = await apiRaw("/me");
  return res.ok ? ((await res.json()) as Me) : null;
});

/** For a signed-in page: the person, or off to sign in (or two-step setup). */
export const signedIn = cache(async (): Promise<Me> => {
  const res = await api("/me");
  if (!res.ok) throw new Error(`GET /me failed with ${res.status}`);
  return (await res.json()) as Me;
});
