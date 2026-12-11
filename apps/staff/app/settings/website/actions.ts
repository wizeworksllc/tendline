"use server";

import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const text = (form: FormData, name: string) => String(form.get(name) ?? "");

/** WEB-07: the footer's public email, phone hours, tagline and BCBA certificate. Two blank languages clear a text. */
export async function updateWebsite(prev: FormState, form: FormData): Promise<FormState> {
  const body = {
    publicEmail: text(form, "publicEmail"),
    phoneHours: { en: text(form, "phoneHoursEn"), es: text(form, "phoneHoursEs") },
    tagline: { en: text(form, "taglineEn"), es: text(form, "taglineEs") },
    bcbaCertificate: text(form, "bcbaCertificate"),
  };
  return (await submit(prev, form, { path: "/settings/website", method: "PATCH", body, refresh: "/settings/website" })).state;
}
