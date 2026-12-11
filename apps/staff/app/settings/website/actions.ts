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

/** WEB-09: show a person on the website, or change their public title and place. */
export async function saveTeamMember(fixedStaffId: string | null, prev: FormState, form: FormData): Promise<FormState> {
  const staffId = fixedStaffId ?? text(form, "staffId");
  if (!staffId) return { ...prev, error: "Choose who to show", values: Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)])) };
  const body = { title: { en: text(form, "titleEn"), es: text(form, "titleEs") }, position: Number(text(form, "position") || "1") };
  return (await submit(prev, form, { path: `/settings/website/team/${encodeURIComponent(staffId)}`, method: "PUT", body, refresh: "/settings/website" })).state;
}

/** WEB-09: take a person off the website, with their portrait. Returns why it was refused, or null once done. */
export async function removeTeamMember(staffId: string): Promise<string | null> {
  const res = await api(`/settings/website/team/${encodeURIComponent(staffId)}`, { method: "DELETE" });
  if (res.status === 400 || res.status === 404) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`DELETE /settings/website/team/:id failed with ${res.status}`);
  revalidatePath("/settings/website");
  return null;
}
