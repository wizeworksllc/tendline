"use server";

import { revalidatePath } from "next/cache";
import { AUDIENCES, BLOCK_FIELDS, MAX_FACTS, MAX_POINTS, MAX_SERVICE_STEPS, type ApiError, type ClientService, type MovableBlockKind, type SiteImageSlot, type WebsiteBlockKind } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { api } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { staffLang } from "@/lib/lang";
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
  // D-60: the sign-in photo is on Settings: Branding.
  revalidatePath("/settings/branding");
  return null;
}

/** WEB-09: show a person on the website, or change their public title and place. */
export async function saveTeamMember(fixedStaffId: string | null, prev: FormState, form: FormData): Promise<FormState> {
  const staffId = fixedStaffId ?? text(form, "staffId");
  if (!staffId) return { ...prev, error: staffWords(await staffLang()).settings.website.member.chooseWho, values: Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)])) };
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

/** WEB-10: both languages of one text; two blanks clear it, so the default words show. */
const local = (form: FormData, name: string) => ({ en: text(form, `${name}En`), es: text(form, `${name}Es`) });

/** WEB-10: a section's own words. Blank fields go back to the default words. */
export async function saveBlock(kind: WebsiteBlockKind, prev: FormState, form: FormData): Promise<FormState> {
  const has = BLOCK_FIELDS[kind];
  const body: Record<string, unknown> = {};
  if (has.title) body.title = local(form, "title");
  if (has.body) body.body = local(form, "body");
  if (has.facts) {
    body.facts = Array.from({ length: MAX_FACTS }, (_, i) => ({ value: local(form, `fact${i}Value`), label: local(form, `fact${i}Label`) })).filter(
      (f) => [f.value.en, f.value.es, f.label.en, f.label.es].some((x) => x.trim()),
    );
  }
  if (has.audiences) body.audiences = AUDIENCES.map((audience) => ({ audience, title: local(form, `${audience}Title`), body: local(form, `${audience}Body`) }));
  return (await submit(prev, form, { path: `/settings/website/blocks/${kind}`, method: "PATCH", body, refresh: "/settings/website" })).state;
}

/** WEB-10: turn a section on or off at once. Returns why it was refused, or null once done. */
export async function setBlockEnabled(kind: MovableBlockKind, enabled: boolean): Promise<string | null> {
  const res = await api(`/settings/website/blocks/${kind}`, { method: "PATCH", body: JSON.stringify({ enabled }) });
  if (res.status === 400 || res.status === 404) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`PATCH /settings/website/blocks/${kind} failed with ${res.status}`);
  revalidatePath("/settings/website");
  return null;
}

/** WEB-10: the sections in their new order. Returns why it was refused, or null once done. */
export async function orderBlocks(kinds: MovableBlockKind[]): Promise<string | null> {
  const res = await api("/settings/website/blocks/order", { method: "PUT", body: JSON.stringify({ kinds }) });
  if (res.status === 400) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`PUT /settings/website/blocks/order failed with ${res.status}`);
  revalidatePath("/settings/website");
  return null;
}

/** WEB-11: add a role, or change one. Every text in English and Spanish. */
export async function saveRole(id: string | null, prev: FormState, form: FormData): Promise<FormState> {
  const body = {
    title: local(form, "title"),
    area: local(form, "area"),
    description: local(form, "description"),
    schedule: text(form, "schedule"),
    applyEmail: text(form, "applyEmail"),
    applyUrl: text(form, "applyUrl"),
    position: Number(text(form, "position") || "1"),
  };
  const path = id ? `/settings/website/roles/${encodeURIComponent(id)}` : "/settings/website/roles";
  return (await submit(prev, form, { path, method: id ? "PATCH" : "POST", body, refresh: "/settings/website" })).state;
}

/** WEB-11: open or close a role at once. Returns why it was refused, or null once done. */
export async function setRoleOpen(id: string, open: boolean): Promise<string | null> {
  const res = await api(`/settings/website/roles/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ open }) });
  if (res.status === 400 || res.status === 404) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`PATCH /settings/website/roles/:id failed with ${res.status}`);
  revalidatePath("/settings/website");
  return null;
}

/** WEB-11: delete a role. Returns why it was refused, or null once done. */
export async function removeRole(id: string): Promise<string | null> {
  const res = await api(`/settings/website/roles/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (res.status === 400 || res.status === 404) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`DELETE /settings/website/roles/:id failed with ${res.status}`);
  revalidatePath("/settings/website");
  return null;
}

/** WEB-12: the ZIP codes served, typed as a list. Blank turns the ZIP check off. */
export async function updateServiceZips(prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: "/settings/website/zips", method: "PUT", body: { serviceZips: text(form, "serviceZips") }, refresh: "/settings/website" })).state;
}

/** WEB-13: one service's words on the services page. Blank fields go back to the default words; a blank step is dropped. */
export async function saveService(kind: ClientService, prev: FormState, form: FormData): Promise<FormState> {
  const body = {
    privatePay: form.get("privatePay") === "yes",
    summary: local(form, "summary"),
    body: local(form, "body"),
    steps: Array.from({ length: MAX_SERVICE_STEPS }, (_, i) => local(form, `step${i}`)),
  };
  return (await submit(prev, form, { path: `/settings/website/services/${kind}`, method: "PUT", body, refresh: "/settings/website" })).state;
}

/** WEB-14: one part of the about page. Two blank languages clear a text; a blank row is dropped. */
export async function saveAbout(part: "words" | "mission" | "values" | "different", prev: FormState, form: FormData): Promise<FormState> {
  const points = () => Array.from({ length: MAX_POINTS }, (_, i) => ({ title: local(form, `point${i}Title`), body: local(form, `point${i}Body`) }));
  const body =
    part === "words"
      ? { intro: local(form, "intro"), story: local(form, "story") }
      : part === "mission"
        ? { mission: local(form, "mission") }
        : { [part]: points() };
  return (await submit(prev, form, { path: "/settings/website/about", method: "PATCH", body, refresh: "/settings/website" })).state;
}

/** WEB-15: add a testimonial (the person's written agreement confirmed) or change one. */
export async function saveTestimonial(id: string | null, prev: FormState, form: FormData): Promise<FormState> {
  const body = {
    quote: local(form, "quote"),
    name: text(form, "name"),
    role: text(form, "role"),
    service: text(form, "service") || null,
    position: Number(text(form, "position") || "1"),
    ...(id ? {} : { consent: form.get("consent") === "yes" }),
  };
  const path = id ? `/settings/website/testimonials/${encodeURIComponent(id)}` : "/settings/website/testimonials";
  return (await submit(prev, form, { path, method: id ? "PATCH" : "POST", body, refresh: "/settings/website" })).state;
}

/** WEB-15: show or hide a testimonial at once. Returns why it was refused, or null once done. */
export async function setTestimonialShown(id: string, shown: boolean): Promise<string | null> {
  const res = await api(`/settings/website/testimonials/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ shown }) });
  if (res.status === 400 || res.status === 404) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`PATCH /settings/website/testimonials/:id failed with ${res.status}`);
  revalidatePath("/settings/website");
  return null;
}

/** WEB-15: delete a testimonial. Returns why it was refused, or null once done. */
export async function removeTestimonial(id: string): Promise<string | null> {
  const res = await api(`/settings/website/testimonials/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (res.status === 400 || res.status === 404) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`DELETE /settings/website/testimonials/:id failed with ${res.status}`);
  revalidatePath("/settings/website");
  return null;
}
