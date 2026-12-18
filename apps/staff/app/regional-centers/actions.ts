"use server";

import { redirect } from "next/navigation";
import type { RegionalCenter, RegionalCenterInput } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { centsFrom } from "@/lib/format";
import type { FormState } from "@/lib/form-state";
import { staffLang } from "@/lib/lang";
import { refused, submit } from "@/lib/submit";

/** The API's path, and the page a change refreshes. */
const BASE = "/settings/regional-centers";
const PAGE = "/regional-centers";

const send = (prev: FormState, form: FormData, path: string, method: string, body: unknown) =>
  submit(prev, form, { path, method, body, refresh: PAGE });

/** The center fields present in a form. Each dialog sends only its own fields. */
function centerBody(form: FormData): RegionalCenterInput {
  const body: Record<string, unknown> = {};
  for (const [key, raw] of form.entries()) {
    if (key.startsWith("$")) continue;
    const v = String(raw).trim();
    if (key === "counties") body.counties = v.split(",").map((c) => c.trim()).filter(Boolean);
    else if (key === "active") body.active = v === "true";
    else if (key === "layoutCheckedOn") body.layoutCheckedOn = v || null;
    else body[key] = v;
  }
  return body as RegionalCenterInput;
}

/** PLAT-07: add a Regional Center, then open it. */
export async function createRegionalCenter(prev: FormState, form: FormData): Promise<FormState> {
  const { state, res } = await send(prev, form, BASE, "POST", centerBody(form));
  if (state.error || state.warning) return state;
  const created = (await res.json()) as RegionalCenter;
  redirect(`${PAGE}/${created.id}`);
}

/** PLAT-07: change the fields a dialog or form sent. */
export async function updateRegionalCenter(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await send(prev, form, `${BASE}/${encodeURIComponent(id)}`, "PATCH", centerBody(form))).state;
}

/** PLAT-07: a vendored service and its first rate. */
export async function addVendorService(centerId: string, prev: FormState, form: FormData): Promise<FormState> {
  const rateCents = centsFrom(String(form.get("rate") ?? ""));
  if (rateCents === null) return refused(prev, form, staffWords(await staffLang()).settings.centers.rateError);
  const body = {
    name: form.get("name"),
    vendorNumber: form.get("vendorNumber"),
    serviceCode: form.get("serviceCode"),
    subCode: form.get("subCode"),
    unit: form.get("unit"),
    kind: form.get("kind"),
    rateCents,
    effectiveFrom: form.get("effectiveFrom"),
  };
  return (await send(prev, form, `${BASE}/${encodeURIComponent(centerId)}/services`, "POST", body)).state;
}

/** PLAT-07: a new rate with its start date. Earlier rates are kept. */
export async function addRate(serviceId: string, prev: FormState, form: FormData): Promise<FormState> {
  const rateCents = centsFrom(String(form.get("rate") ?? ""));
  if (rateCents === null) return refused(prev, form, staffWords(await staffLang()).settings.centers.rateError);
  const path = `/settings/vendor-services/${encodeURIComponent(serviceId)}/rates`;
  return (await send(prev, form, path, "POST", { rateCents, effectiveFrom: form.get("effectiveFrom") })).state;
}

/** PLAT-07: remove a rate that has not started yet. */
export async function removeRate(serviceId: string, rateId: string, prev: FormState, form: FormData): Promise<FormState> {
  const path = `/settings/vendor-services/${encodeURIComponent(serviceId)}/rates/${encodeURIComponent(rateId)}`;
  return (await send(prev, form, path, "DELETE", undefined)).state;
}
