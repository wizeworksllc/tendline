"use server";

import { redirect } from "next/navigation";
import type { FacilityAdded, FacilityInput, FacilitySessionInput, NewCustomerInput, NewFacilityInput, SessionHeldInput, SessionOutcome } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { readWeek } from "@tendline/ui/week-lines";
import { customerPage } from "@/app/billing/private-pay/customers";
import type { FormState } from "@/lib/form-state";
import { staffLang } from "@/lib/lang";
import { acknowledged, refused, submit } from "@/lib/submit";

/** The API's path, and the page a change refreshes. */
const BASE = "/settings/facilities";
const PAGE = "/community-partners";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** The facility in a form, or null when the check-in distance is not a whole number. */
function facility(form: FormData): FacilityInput | null {
  const radius = text(form, "radiusMeters").replace(/[,\s]/g, "");
  if (radius !== "" && !/^\d{1,4}$/.test(radius)) return null;
  return {
    name: text(form, "name"),
    type: text(form, "type") as FacilityInput["type"],
    addressLine: text(form, "addressLine"),
    city: text(form, "city"),
    zip: text(form, "zip"),
    phone: text(form, "phone") || null,
    radiusMeters: radius === "" ? null : Number(radius),
    ...(form.has("customerId") ? { customerId: text(form, "customerId") || null } : {}),
    ...(form.has("active") ? { active: form.get("active") === "true" } : {}),
  };
}

const notANumber = async () => staffWords(await staffLang()).settings.facilities.distanceError;

/** Who pays, when it is the place itself: the contact and email on its new customer record. */
const ownPayer = (form: FormData) => ({ contactName: text(form, "contactName") || null, email: text(form, "email") || null });

/** "Another customer" with none picked: the form says so. Null when there is nothing wrong. */
async function noneChosen(prev: FormState, form: FormData): Promise<FormState | null> {
  if (text(form, "payer") !== "other" || text(form, "customerId")) return null;
  return refused(prev, form, staffWords(await staffLang()).office.partners.payer.needed);
}

/** VISIT-10, D-111: a home or program, and who pays for sessions there, in one step. Then its own page, or its rates. */
export async function addFacility(prev: FormState, form: FormData): Promise<FormState> {
  const details = facility(form);
  if (!details) return refused(prev, form, await notANumber());
  const missing = await noneChosen(prev, form);
  if (missing) return missing;
  const body: NewFacilityInput = text(form, "payer") === "self" ? { ...details, payer: ownPayer(form) } : details;
  const { state, res } = await submit(prev, form, { path: BASE, method: "POST", body, refresh: PAGE });
  if (state.error || state.warning) return state;
  const made = (await res.json()) as FacilityAdded;
  redirect(made.customerId ? `${customerPage(made.customerId)}?open=rate` : `${PAGE}/${made.id}`);
}

/** BILL-07, D-111: who pays for sessions at a place that has nobody yet. */
export async function setPayer(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const missing = await noneChosen(prev, form);
  if (missing) return missing;
  if (text(form, "payer") === "other") {
    const body: FacilityInput = { customerId: text(form, "customerId") };
    return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}`, method: "PATCH", body, refresh: PAGE })).state;
  }
  const body: NewCustomerInput = { facilityId: id, ...ownPayer(form) };
  const { state, res } = await submit(prev, form, { path: "/private-pay/customers", method: "POST", body, refresh: PAGE });
  if (state.error || state.warning) return state;
  redirect(`${customerPage(((await res.json()) as { id: string }).id)}?open=rate`);
}

/** VISIT-10: change a facility. A new address is found on the map again. */
export async function updateFacility(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = facility(form);
  if (!body) return refused(prev, form, await notANumber());
  return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}`, method: "PATCH", body, refresh: PAGE })).state;
}

/** D-127: the hours a facility is open, the whole week at once. */
export async function saveFacilityHours(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { windows: readWeek(form, false) };
  return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}/hours`, method: "PUT", body, refresh: `${PAGE}/${id}` })).state;
}

const SESSIONS = "/facility-sessions";

/** VISIT-10: book training or consulting at a facility. STAFF-04 warns about an expired credential. */
export async function scheduleSession(facilityId: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: FacilitySessionInput = {
    facilityId,
    staffId: text(form, "staffId"),
    service: text(form, "service") as FacilitySessionInput["service"],
    topic: text(form, "topic") || null,
    day: text(form, "day"),
    start: text(form, "start"),
    end: text(form, "end"),
    acknowledge: acknowledged(form),
  };
  return (await submit(prev, form, { path: SESSIONS, method: "POST", body, refresh: `${PAGE}/${facilityId}` })).state;
}

/** Move a booked session: another day, time, person, service or topic. */
export async function moveSession(id: string, facilityId: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: FacilitySessionInput = {
    staffId: text(form, "staffId"),
    service: text(form, "service") as FacilitySessionInput["service"],
    topic: text(form, "topic") || null,
    day: text(form, "day"),
    start: text(form, "start"),
    end: text(form, "end"),
    acknowledge: acknowledged(form),
  };
  return (await submit(prev, form, { path: `${SESSIONS}/${encodeURIComponent(id)}`, method: "PATCH", body, refresh: `${PAGE}/${facilityId}` })).state;
}

/** Cancel a booked session. The reason stays on the record. */
export async function cancelSession(id: string, facilityId: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: FacilitySessionInput = { status: "cancelled", cancelReason: text(form, "cancelReason") };
  return (await submit(prev, form, { path: `${SESSIONS}/${encodeURIComponent(id)}`, method: "PATCH", body, refresh: `${PAGE}/${facilityId}` })).state;
}

/** D-111: what happened to a session whose day has passed: held at these times, not held, or moved to a day ahead. */
export async function fixSession(id: string, facilityId: string, prev: FormState, form: FormData): Promise<FormState> {
  const outcome = text(form, "outcome") as SessionOutcome;
  if (outcome === "not_held") return cancelSession(id, facilityId, prev, form);
  const when = { day: text(form, "day"), start: text(form, "start"), end: text(form, "end") };
  const one = `${SESSIONS}/${encodeURIComponent(id)}`;
  const refresh = `${PAGE}/${facilityId}`;
  if (outcome === "moved") {
    const body: FacilitySessionInput = { ...when, acknowledge: acknowledged(form) };
    return (await submit(prev, form, { path: one, method: "PATCH", body, refresh })).state;
  }
  const body: SessionHeldInput = { ...when, note: text(form, "note") };
  return (await submit(prev, form, { path: `${one}/held`, method: "POST", body, refresh })).state;
}
