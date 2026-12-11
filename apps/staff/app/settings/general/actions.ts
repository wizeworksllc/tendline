"use server";

import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

/** PLAT-07: the agency's legal name, main phone, mailing address and referral email. */
export async function updateProfile(prev: FormState, form: FormData): Promise<FormState> {
  const body = {
    legalName: String(form.get("legalName") ?? ""),
    mainPhone: String(form.get("mainPhone") ?? ""),
    mailingAddress: String(form.get("mailingAddress") ?? ""),
    referralEmail: String(form.get("referralEmail") ?? ""),
  };
  return (await submit(prev, form, { path: "/settings/general", method: "PATCH", body, refresh: "/settings/general" })).state;
}

/** CONTENT-08: whether a BCBA may write and publish news and library items. Owner and Operations always may. */
export async function setBcbaPublish(prev: FormState, form: FormData): Promise<FormState> {
  const body = { contentBcbaPublish: form.get("on") === "true" };
  return (await submit(prev, form, { path: "/settings/rules", method: "PATCH", body, refresh: "/settings/general" })).state;
}
