"use server";

import type { ClientService } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import type { FormState } from "@/lib/form-state";
import { staffLang } from "@/lib/lang";
import { refused, submit } from "@/lib/submit";

const PAGE = "/settings/service-log-templates";

/** VISIT-28: a new version of a service's service log form. */
export async function saveServiceLogTemplate(service: ClientService, prev: FormState, form: FormData): Promise<FormState> {
  let fields: unknown;
  try {
    fields = JSON.parse(String(form.get("fields") ?? ""));
  } catch (e) {
    if (e instanceof SyntaxError) return refused(prev, form, staffWords(await staffLang()).settings.noteTemplates.unreadable);
    throw e;
  }
  return (await submit(prev, form, { path: `${PAGE}/${service}`, method: "PUT", body: { fields }, refresh: PAGE })).state;
}
