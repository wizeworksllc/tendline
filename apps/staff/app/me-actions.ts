"use server";

// The signed-in person's own sidebar (NAV-05, NAV-08). Nothing here changes
// anyone else's data.
import type { FormState } from "@/lib/form-state";
import { api } from "@/lib/api";
import { submit } from "@/lib/submit";

/** NAV-05: keep the collapse choice so it follows the person to other devices. The cookie already holds it here. */
export async function saveCollapsed(collapsed: boolean): Promise<void> {
  await api("/me/preferences", { method: "PATCH", body: JSON.stringify({ sidebarCollapsed: collapsed }) });
}

/** NAV-08: show or hide the pinned clients section. The form's "on" field says which. */
export async function setShowPinned(prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: "/me/preferences", method: "PATCH", body: { showPinned: form.get("on") === "true" }, refresh: "/" })).state;
}

/** NAV-08: pin a client to the sidebar. */
export async function pinClient(clientId: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/me/pins/${encodeURIComponent(clientId)}`, method: "PUT", refresh: "/" })).state;
}

/** NAV-08: take a client off the sidebar. */
export async function unpinClient(clientId: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/me/pins/${encodeURIComponent(clientId)}`, method: "DELETE", refresh: "/" })).state;
}
