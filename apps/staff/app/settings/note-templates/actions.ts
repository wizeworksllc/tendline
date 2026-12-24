"use server";

import { redirect } from "next/navigation";
import type { ClientService } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import type { FormState } from "@/lib/form-state";
import { staffLang } from "@/lib/lang";
import { refused, submit } from "@/lib/submit";

const PAGE = "/settings/note-templates";

/** The name and fields the editor sent; the fields are JSON from FieldsEditor. */
function body(form: FormData): { name: string; fields: unknown } | null {
  try {
    return { name: String(form.get("name") ?? ""), fields: JSON.parse(String(form.get("fields") ?? "")) };
  } catch (e) {
    if (e instanceof SyntaxError) return null;
    throw e;
  }
}

/** VISIT-07 (D-145): a service's first note template. On success its page opens, to add the other fields. */
export async function createNoteTemplate(prev: FormState, form: FormData): Promise<FormState> {
  const b = body(form);
  if (!b) return refused(prev, form, staffWords(await staffLang()).settings.noteTemplates.unreadable);
  const service = String(form.get("service") ?? "");
  const { state } = await submit(prev, form, { path: PAGE, method: "POST", body: { ...b, service }, refresh: PAGE });
  if (state.error || state.warning) return state;
  redirect(`${PAGE}/${service}/edit`);
}

/** VISIT-07: a new version of a service's note template. */
export async function saveNoteTemplate(service: ClientService, prev: FormState, form: FormData): Promise<FormState> {
  const b = body(form);
  if (!b) return refused(prev, form, staffWords(await staffLang()).settings.noteTemplates.unreadable);
  return (await submit(prev, form, { path: `${PAGE}/${service}`, method: "PUT", body: b, refresh: PAGE })).state;
}
