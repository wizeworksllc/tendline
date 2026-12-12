"use server";

import { redirect } from "next/navigation";
import type { PlanType } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import type { FormState } from "@/lib/form-state";
import { staffLang } from "@/lib/lang";
import { refused, submit } from "@/lib/submit";

const PAGE = "/settings/plan-templates";

/** The template as the form sent it; the sections are JSON from SectionsEditor. */
function body(form: FormData) {
  try {
    const months = String(form.get("reviewMonths") ?? "").trim();
    return {
      name: String(form.get("name") ?? ""),
      nameEs: String(form.get("nameEs") ?? "").trim() || null,
      sections: JSON.parse(String(form.get("sections") ?? "")) as unknown,
      signerRoles: form.getAll("signerRoles").map(String),
      // A number the API checks; text it can't read is sent as is, so it says what is wrong.
      reviewMonths: months === "" ? null : /^\d+$/.test(months) ? Number(months) : months,
    };
  } catch (e) {
    if (e instanceof SyntaxError) return null;
    throw e;
  }
}

/** CLIENT-03: a plan type's first template. On success the page opens it. */
export async function createPlanTemplate(prev: FormState, form: FormData): Promise<FormState> {
  const b = body(form);
  if (!b) return refused(prev, form, staffWords(await staffLang()).settings.planTemplates.unreadable);
  const type = String(form.get("type") ?? "");
  const { state } = await submit(prev, form, { path: PAGE, method: "POST", body: { ...b, type }, refresh: PAGE });
  if (state.error || state.warning) return state;
  redirect(`${PAGE}?type=${type}`);
}

/** CLIENT-03: a change to a plan type's template. */
export async function savePlanTemplate(type: PlanType, prev: FormState, form: FormData): Promise<FormState> {
  const b = body(form);
  if (!b) return refused(prev, form, staffWords(await staffLang()).settings.planTemplates.unreadable);
  return (await submit(prev, form, { path: `${PAGE}/${type}`, method: "PUT", body: b, refresh: PAGE })).state;
}
