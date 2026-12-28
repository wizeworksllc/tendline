import { cache } from "react";
import type { AuthorizationDetail, AuthorizationList } from "@tendline/contracts";
import { api } from "@/lib/api";

/** AUTH-08: every authorization the reader may see. Asked once: a page beside its list draws the list too. */
export const listAuthorizations = cache(async (): Promise<AuthorizationList> => {
  const res = await api("/authorizations");
  if (!res.ok) throw new Error(`GET /authorizations failed with ${res.status}`);
  return (await res.json()) as AuthorizationList;
});

/** One authorization, or null when the reader has none with that ID. */
export const getAuthorization = cache(async (id: string): Promise<AuthorizationDetail | null> => {
  const res = await api(`/authorizations/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /authorizations/:id failed with ${res.status}`);
  return (await res.json()) as AuthorizationDetail;
});
