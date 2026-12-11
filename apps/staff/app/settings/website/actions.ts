"use server";

import { revalidatePath } from "next/cache";
import type { ApiError, SiteImageSlot } from "@tendline/contracts";
import { api } from "@/lib/api";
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

/** WEB-08: take an image off the website. Returns why it was refused, or null once done. */
export async function removeSiteImage(slot: SiteImageSlot): Promise<string | null> {
  const res = await api(`/settings/website/images/${encodeURIComponent(slot)}`, { method: "DELETE" });
  if (res.status === 400 || res.status === 404) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`DELETE /settings/website/images/${slot} failed with ${res.status}`);
  revalidatePath("/settings/website");
  return null;
}
