"use server";

import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

/** PLAT-07: the agency's legal name, main phone and referral email. */
export async function updateProfile(prev: FormState, form: FormData): Promise<FormState> {
  const body = {
    legalName: String(form.get("legalName") ?? ""),
    mainPhone: String(form.get("mainPhone") ?? ""),
    referralEmail: String(form.get("referralEmail") ?? ""),
  };
  return (await submit(prev, form, { path: "/settings/general", method: "PATCH", body, refresh: "/settings/general" })).state;
}
