"use server";

import type { FormState } from "@/lib/form-state";
import { getWords } from "@/lib/lang";
import { submit } from "@/lib/submit";

/** PLAT-07: the agency's legal name, main phone, mailing address and referral email. */
export async function updateProfile(prev: FormState, form: FormData): Promise<FormState> {
  const body = {
    legalName: String(form.get("legalName") ?? ""),
    mainPhone: String(form.get("mainPhone") ?? ""),
    mailingAddress: String(form.get("mailingAddress") ?? ""),
    referralEmail: String(form.get("referralEmail") ?? ""),
  };
  const w = (await getWords()).t.settings.general;
  const fields = { CRISIS_LINE_SAME: { field: "mainPhone", message: w.phoneIsCrisis } };
  return (await submit(prev, form, { path: "/settings/general", method: "PATCH", body, refresh: "/settings/general", fields })).state;
}

/** PLAT-07: the name people see, the crisis line, the time zone and the default language. */
export async function updateSetup(prev: FormState, form: FormData): Promise<FormState> {
  const body = {
    displayName: String(form.get("displayName") ?? ""),
    crisisLine: String(form.get("crisisLine") ?? ""),
    timeZone: String(form.get("timeZone") ?? ""),
    defaultLanguage: String(form.get("defaultLanguage") ?? ""),
  };
  const w = (await getWords()).t.settings.general;
  const fields = { CRISIS_LINE_SAME: { field: "crisisLine", message: w.crisisSame } };
  return (await submit(prev, form, { path: "/settings/general/setup", method: "PATCH", body, refresh: "/settings/general", fields })).state;
}

/** CONTENT-08: whether a BCBA may write and publish news and library items. Owner and Operations always may. */
export async function setBcbaPublish(prev: FormState, form: FormData): Promise<FormState> {
  const body = { contentBcbaPublish: form.get("on") === "true" };
  return (await submit(prev, form, { path: "/settings/rules", method: "PATCH", body, refresh: "/settings/general" })).state;
}

/** LMS-05: whether a BCBA may build and publish training courses. Owner and Operations always may. */
export async function setBcbaBuild(prev: FormState, form: FormData): Promise<FormState> {
  const body = { trainingBcbaBuild: form.get("on") === "true" };
  return (await submit(prev, form, { path: "/settings/rules", method: "PATCH", body, refresh: "/settings/general" })).state;
}
