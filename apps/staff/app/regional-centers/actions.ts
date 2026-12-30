"use server";

import { redirect } from "next/navigation";
import type { ApiError, NewRegionalCenterInput, RegionalCenter, RegionalCenterInput, UnitRounding, UnitsPeriod, VendorServiceChange, VendorServiceInput, WorksheetGrouping } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { api } from "@/lib/api";
import { changed } from "@/lib/changed";
import { centsFrom } from "@/lib/format";
import type { FormState } from "@/lib/form-state";
import { staffLang } from "@/lib/lang";
import { fieldRefused, submit } from "@/lib/submit";
import { centerPage } from "./centers";

/** The API's path, and the page a change refreshes. */
const BASE = "/settings/regional-centers";
const PAGE = "/regional-centers";
const center = (id: string) => `${BASE}/${encodeURIComponent(id)}`;
const service = (id: string) => `/settings/vendor-services/${encodeURIComponent(id)}`;
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const countiesIn = (typed: string) => typed.split(",").map((c) => c.trim()).filter(Boolean);
const errorWords = async () => staffWords(await staffLang()).office.centers.form.errors;

/** D-147: a service also shows on Services, which is not under PAGE. */
const SERVICES = "/services";
/** D-179: a community partner's services show on its own page. */
const PARTNERS = "/community-partners";

type Errors = Record<string, string>;
const none = (errors: Errors) => Object.keys(errors).length === 0;

/**
 * A service and its first rate, from fields that start with `at`. The errors go
 * under the fields: a new service needs all of them but the sub-code.
 */
async function newService(form: FormData, at = "", partner = false): Promise<{ body: VendorServiceInput; errors: Errors }> {
  const w = await errorWords();
  const get = (key: string) => text(form, `${at}${key}`);
  const rateCents = centsFrom(get("rate"));
  const errors: Errors = {};
  // D-179: a community partner may have no vendor number for the agency.
  for (const key of partner ? ["name", "serviceCode"] : ["name", "vendorNumber", "serviceCode"]) if (!get(key)) errors[`${at}${key}`] = w.needed;
  if (!get("kind")) errors[`${at}kind`] = w.kind;
  if (rateCents === null) errors[`${at}rate`] = w.rate;
  if (!get("effectiveFrom")) errors[`${at}effectiveFrom`] = w.starts;
  return {
    errors,
    body: {
      name: get("name"),
      kind: get("kind") as VendorServiceInput["kind"],
      vendorNumber: get("vendorNumber") || null,
      serviceCode: get("serviceCode"),
      subCode: get("subCode") || null,
      unit: get("unit") as VendorServiceInput["unit"],
      rateCents: rateCents ?? 0,
      effectiveFrom: get("effectiveFrom"),
    },
  };
}

/** PLAT-07 (D-114): a Regional Center and, when anything about it is typed, the first service it pays for. Then its own page. */
export async function createRegionalCenter(prev: FormState, form: FormData): Promise<FormState> {
  const typed = ["name", "vendorNumber", "serviceCode", "subCode", "rate"].some((k) => text(form, `first-${k}`));
  const first = typed ? await newService(form, "first-") : null;
  if (first && !none(first.errors)) return fieldRefused(prev, form, first.errors);
  const body: NewRegionalCenterInput = {
    name: text(form, "name"),
    shortName: text(form, "shortName") || null,
    counties: countiesIn(text(form, "counties")),
    invoiceMethod: text(form, "invoiceMethod") as RegionalCenter["invoiceMethod"],
    ...(first ? { service: first.body } : {}),
  };
  const { state, res } = await submit(prev, form, { path: BASE, method: "POST", body, refresh: PAGE });
  if (state.error || state.warning) return state;
  redirect(centerPage(((await res.json()) as RegionalCenter).id));
}

const change = async (id: string, prev: FormState, form: FormData, body: RegionalCenterInput) =>
  (await submit(prev, form, { path: center(id), method: "PATCH", body, refresh: PAGE })).state;

export async function saveDetails(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return change(id, prev, form, { name: text(form, "name"), shortName: text(form, "shortName") || null, counties: countiesIn(text(form, "counties")) });
}

/** PLAT-07, D-102: who to call about vendor services, and where special incident reports go. */
export async function saveContacts(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const keys = ["vendorContactName", "vendorContactPhone", "sirPhone", "sirFax", "sirFormUrl"] as const;
  return change(id, prev, form, Object.fromEntries(keys.map((k) => [k, text(form, k) || null])));
}

type Layout = Pick<RegionalCenter, "invoiceMethod" | "worksheetGrouping" | "unitRounding">;
const linesIn = (form: FormData) => ({
  worksheetGrouping: text(form, "worksheetGrouping") as WorksheetGrouping,
  unitRounding: text(form, "unitRounding") as UnitRounding,
});

/** BILL-01 (D-114): how the center is invoiced. A layout checked against the old way is not checked any more. */
export async function saveInvoicing(id: string, was: Layout, prev: FormState, form: FormData): Promise<FormState> {
  const now: Layout = { invoiceMethod: text(form, "invoiceMethod") as Layout["invoiceMethod"], ...linesIn(form) };
  const same = now.invoiceMethod === was.invoiceMethod && now.worksheetGrouping === was.worksheetGrouping && now.unitRounding === was.unitRounding;
  // D-177: how units are written is not part of the layout.
  const unitsPeriod = text(form, "unitsPeriod") as UnitsPeriod;
  return change(id, prev, form, { ...now, unitsPeriod, ebillingNotes: text(form, "ebillingNotes") || null, ...(same ? {} : { layoutCheckedOn: null }) });
}

/** BILL-01 (D-114): somebody put the worksheet beside a real invoice and it matches. */
export async function confirmLayout(id: string, today: string, prev: FormState, form: FormData): Promise<FormState> {
  return change(id, prev, form, { ...linesIn(form), layoutCheckedOn: today });
}

/** PLAT-07: a vendored service and its first rate. From Services no center is known, so the form names it (D-147). */
export async function addVendorService(known: string | null, prev: FormState, form: FormData): Promise<FormState> {
  const { body, errors } = await newService(form);
  const centerId = known ?? text(form, "centerId");
  if (!centerId) errors.centerId = (await errorWords()).center;
  if (!none(errors)) return fieldRefused(prev, form, errors);
  const { state } = await submit(prev, form, { path: `${center(centerId)}/services`, method: "POST", body, refresh: PAGE });
  await changed(SERVICES);
  return state;
}

/** D-179: a service a community partner pays for, and its first rate. */
export async function addPartnerService(partnerId: string, prev: FormState, form: FormData): Promise<FormState> {
  const { body, errors } = await newService(form, "", true);
  if (!none(errors)) return fieldRefused(prev, form, errors);
  const { state } = await submit(prev, form, { path: `/settings/partners/${encodeURIComponent(partnerId)}/services`, method: "POST", body, refresh: PARTNERS });
  return state;
}

/**
 * PLAT-07 (D-114): fix a service and, when a rate is typed, add it. The form
 * leaves out what an invoice or an authorization already uses. `suggested` is
 * the start date the form filled in itself: alone, it is not a new rate.
 */
export async function saveService(id: string, suggested: string, partner: boolean, prev: FormState, form: FormData): Promise<FormState> {
  const w = await errorWords();
  const errors: Errors = {};
  const body: Record<string, unknown> = { name: text(form, "name") };
  if (text(form, "kind")) body.kind = text(form, "kind");
  else errors.kind = w.kind;
  for (const key of ["vendorNumber", "serviceCode"]) {
    if (!form.has(key)) continue;
    // D-179: a community partner's service may have no vendor number.
    if (partner && key === "vendorNumber") {
      body[key] = text(form, key) || null;
      continue;
    }
    if (!text(form, key)) errors[key] = w.needed;
    body[key] = text(form, key);
  }
  if (form.has("subCode")) body.subCode = text(form, "subCode") || null;
  if (form.has("unit")) body.unit = text(form, "unit");
  const [rate, starts] = [text(form, "rate"), text(form, "effectiveFrom")];
  if (rate || (starts && starts !== suggested)) {
    const cents = centsFrom(rate);
    if (cents === null) errors.rate = w.rate;
    if (!starts) errors.effectiveFrom = w.starts;
    Object.assign(body, { rateCents: cents, effectiveFrom: starts });
  }
  if (!none(errors)) return fieldRefused(prev, form, errors);
  const { state } = await submit(prev, form, { path: service(id), method: "PATCH", body, refresh: partner ? PARTNERS : PAGE });
  await changed(SERVICES);
  return state;
}

/** Why the API refused, or null once done. Anything else unexpected throws to the error page. */
async function send(path: string, method: string, body?: RegionalCenterInput | VendorServiceChange): Promise<string | null> {
  const res = await api(path, { method, body: body && JSON.stringify(body) });
  if (res.status === 400) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`${method} ${path} failed with ${res.status}`);
  await changed(PAGE, "layout");
  await changed(PARTNERS, "layout");
  await changed(SERVICES);
  return null;
}

/** D-114: stop using a center, or use it again. It is never deleted: past invoices name it. */
export async function setCenterActive(id: string, active: boolean): Promise<string | null> {
  return send(center(id), "PATCH", { active });
}

/** D-114: end a service, or use it again. */
export async function setServiceActive(id: string, active: boolean): Promise<string | null> {
  return send(service(id), "PATCH", { active });
}

/** PLAT-07: remove a rate no month was invoiced at. */
export async function removeRate(serviceId: string, rateId: string): Promise<string | null> {
  return send(`${service(serviceId)}/rates/${encodeURIComponent(rateId)}`, "DELETE");
}
