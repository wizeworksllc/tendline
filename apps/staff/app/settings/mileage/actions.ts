"use server";

import { staffWords } from "@tendline/i18n";
import type { FormState } from "@/lib/form-state";
import { staffLang } from "@/lib/lang";
import { millsFrom } from "@/lib/format";
import { refused, submit } from "@/lib/submit";

const PAGE = "/settings/mileage";

const send = async (prev: FormState, form: FormData, path: string, method: string, body?: unknown) =>
  (await submit(prev, form, { path, method, body, refresh: PAGE })).state;

/** EXP-04: a rate per mile and the day it starts. */
export async function addMileageRate(prev: FormState, form: FormData): Promise<FormState> {
  const rateMills = millsFrom(String(form.get("rate") ?? ""));
  if (rateMills === null || rateMills === 0) return refused(prev, form, staffWords(await staffLang()).settings.mileage.rateError);
  return send(prev, form, `${PAGE}/rates`, "POST", { rateMills, effectiveFrom: String(form.get("effectiveFrom") ?? "") });
}

/** EXP-04: remove a rate that has not started. */
export async function removeMileageRate(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return send(prev, form, `${PAGE}/rates/${encodeURIComponent(id)}`, "DELETE");
}

/** EXP-01, EXP-02: where the first trip starts, and the edit that flags a visit. */
export async function updateMileageRules(prev: FormState, form: FormData): Promise<FormState> {
  const percent = String(form.get("mileageFlagPercent") ?? "").replace(/[%\s]/g, "");
  if (!/^\d{1,3}$/.test(percent)) return refused(prev, form, staffWords(await staffLang()).settings.mileage.percentError);
  return send(prev, form, "/settings/rules", "PATCH", {
    mileageStart: String(form.get("mileageStart") ?? ""),
    mileageFlagPercent: Number(percent),
  });
}

/** Q-29: whether the drive to a facility session is paid, and the next trip starts there. */
export async function setFacilitySessionMileage(prev: FormState, form: FormData): Promise<FormState> {
  return send(prev, form, "/settings/rules", "PATCH", { mileageFacilitySessions: form.get("on") === "true" });
}

/** EXP-01: whether the first and last trips take off the usual commute. */
export async function setDeductCommute(prev: FormState, form: FormData): Promise<FormState> {
  return send(prev, form, "/settings/rules", "PATCH", { mileageDeductCommute: form.get("on") === "true" });
}
