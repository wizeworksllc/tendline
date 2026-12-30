"use server";

import { redirect } from "next/navigation";
import type { ClientDetail, ClientInput } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { getWords } from "@/lib/lang";
import { refused, submit } from "@/lib/submit";
import { readWeek } from "@tendline/ui/week-lines";

/** The API's path, and the page a change refreshes. */
const BASE = "/clients";
const PAGE = "/individuals";

/** The client fields present in a form. Each dialog sends only its own fields. */
function clientBody(form: FormData): ClientInput {
  const body: Record<string, unknown> = {};
  for (const key of new Set(form.keys())) {
    if (key.startsWith("$")) continue;
    if (key === "acknowledge") body.acknowledge = form.get(key) === "yes";
    else if (key === "services") body.services = form.getAll("services").map(String);
    else body[key] = String(form.get(key) ?? "").trim();
  }
  // A dialog that shows the services boxes sends "services-shown", so none ticked means none.
  if (form.has("services-shown")) {
    body.services ??= [];
    delete body["services-shown"];
  }
  return body as ClientInput;
}

/** CLIENT-01: add a client, then open their page. */
export async function createClient(prev: FormState, form: FormData): Promise<FormState> {
  const { state, res } = await submit(prev, form, { path: BASE, method: "POST", body: clientBody(form), refresh: PAGE });
  if (state.error || state.warning) return state;
  redirect(`${PAGE}/${((await res.json()) as ClientDetail).id}`);
}

/** CLIENT-01, CLIENT-05, CLIENT-06: change what a dialog sent, including status. */
export async function updateClient(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const path = `${BASE}/${encodeURIComponent(id)}`;
  return (await submit(prev, form, { path, method: "PATCH", body: clientBody(form), refresh: PAGE })).state;
}

/** AUTH-01: record an authorization. */
export async function addAuthorization(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const units = Number(String(form.get("unitsAuthorized") ?? "").replace(/,/g, ""));
  if (!Number.isFinite(units) || units <= 0) return refused(prev, form, (await getWords()).t.clients.dialogs.unitsInvalid);
  const approved = Number(String(form.get("unitsApproved") ?? "").replace(/,/g, ""));
  if (!Number.isFinite(approved) || approved <= 0 || approved > units) return refused(prev, form, (await getWords()).t.clients.dialogs.approvedInvalid);
  const body = {
    vendorServiceId: form.get("vendorServiceId"),
    number: String(form.get("number") ?? "").trim(),
    startDate: form.get("startDate"),
    endDate: form.get("endDate"),
    unitsAuthorized: units,
    unitsApproved: approved,
  };
  const path = `${BASE}/${encodeURIComponent(id)}/authorizations`;
  return (await submit(prev, form, { path, method: "POST", body, refresh: PAGE })).state;
}

/** AUTH-07: new terms make a new version. The old version ends; its visits not yet billed move over. */
export async function changeAuthorization(id: string, authId: string, prev: FormState, form: FormData): Promise<FormState> {
  const units = Number(String(form.get("unitsAuthorized") ?? "").replace(/,/g, ""));
  if (!Number.isFinite(units) || units <= 0) return refused(prev, form, (await getWords()).t.clients.dialogs.unitsInvalid);
  const approved = Number(String(form.get("unitsApproved") ?? "").replace(/,/g, ""));
  if (!Number.isFinite(approved) || approved <= 0 || approved > units) return refused(prev, form, (await getWords()).t.clients.dialogs.approvedInvalid);
  const body = {
    number: String(form.get("number") ?? "").trim(),
    startDate: form.get("startDate"),
    endDate: form.get("endDate"),
    unitsAuthorized: units,
    unitsApproved: approved,
  };
  const path = `${BASE}/${encodeURIComponent(id)}/authorizations/${encodeURIComponent(authId)}/versions`;
  return (await submit(prev, form, { path, method: "POST", body, refresh: PAGE })).state;
}

const renewalPath = (id: string, authId: string) => `${BASE}/${encodeURIComponent(id)}/authorizations/${encodeURIComponent(authId)}/renewal-requests`;

/** AUTH-06: write the renewal request as a draft, or change the open draft. */
export async function saveRenewalRequest(id: string, authId: string, prev: FormState, form: FormData): Promise<FormState> {
  const units = Number(String(form.get("units") ?? "").replace(/,/g, ""));
  if (!Number.isFinite(units) || units <= 0) return refused(prev, form, (await getWords()).t.clients.dialogs.unitsInvalid);
  const approved = Number(String(form.get("unitsApproved") ?? "").replace(/,/g, ""));
  if (!Number.isFinite(approved) || approved <= 0 || approved > units) return refused(prev, form, (await getWords()).t.clients.dialogs.approvedInvalid);
  const body = { units, startDate: form.get("startDate"), endDate: form.get("endDate"), reason: String(form.get("reason") ?? "").trim() };
  return (await submit(prev, form, { path: renewalPath(id, authId), method: "POST", body, refresh: PAGE })).state;
}

/** AUTH-06, D-54: staff sent the request themselves (step "sent"), or the Regional Center answered it (step "answered"). */
export async function markRenewal(id: string, authId: string, requestId: string, step: "sent" | "answered", prev: FormState, form: FormData): Promise<FormState> {
  const path = `${renewalPath(id, authId)}/${encodeURIComponent(requestId)}/${step}`;
  return (await submit(prev, form, { path, method: "POST", body: { on: form.get("on") }, refresh: PAGE })).state;
}

/** CLIENT-04, VISIT-02: make a visit code, or replace the working one with the reason picked. The old code stops at once. */
export async function issueClientCard(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const reason = form.get("reason");
  const path = `${BASE}/${encodeURIComponent(id)}/card`;
  return (await submit(prev, form, { path, method: "POST", body: reason ? { reason: String(reason) } : {}, refresh: PAGE })).state;
}

/** VISIT-03: take a saved community place off the client; check-ins there are flagged again. */
export async function removePlace(id: string, placeId: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `${BASE}/${id}/places/${placeId}`, method: "DELETE", refresh: PAGE })).state;
}

/** SCHED-04: the client's times that suit them and times to avoid, the whole week. */
export async function saveClientHours(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { windows: readWeek(form, true) };
  return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}/availability`, method: "PUT", body, refresh: `${PAGE}/${id}` })).state;
}
