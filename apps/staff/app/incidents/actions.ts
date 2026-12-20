"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SIR_ANSWERS, type ApiError, type IncidentInput, type SirAnswer, type SirWritten, type SirWrittenView } from "@tendline/contracts";
import { api } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { getWords } from "@/lib/lang";
import { fieldRefused, submit } from "@/lib/submit";

const BASE = "/incidents";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** The dialog's fields as the API takes them. */
const fields = (form: FormData): IncidentInput => ({
  occurredOn: text(form, "occurredOn"),
  occurredTime: text(form, "occurredTime"),
  place: text(form, "place"),
  kindId: text(form, "kindId"),
  clientId: text(form, "clientId") || null,
  staffIds: form.getAll("staffIds").map(String).filter(Boolean),
  whatHappened: text(form, "whatHappened"),
  injuries: text(form, "injuries"),
  actionTaken: text(form, "actionTaken"),
  sirAnswers: form.getAll("sirAnswers").map(String).filter((x): x is SirAnswer => SIR_ANSWERS.some((a) => a === x)),
});

/** D-102: "Did any of these happen?" needs an answer, and None of these stands alone. Null when it is fine. */
async function sirRefused(prev: FormState, form: FormData): Promise<FormState | null> {
  const ticked = form.getAll("sirAnswers").map(String);
  const t = (await getWords()).t.quality.incidents;
  if (!ticked.length) return fieldRefused(prev, form, { sirAnswers: t.chooseSir });
  if (ticked.includes("none") && ticked.length > 1) return fieldRefused(prev, form, { sirAnswers: t.noneAlone });
  return null;
}

/** QA-01: a new report. The incident opens once sent. */
export async function reportIncident(prev: FormState, form: FormData): Promise<FormState> {
  const sir = await sirRefused(prev, form);
  if (sir) return sir;
  const { state, res } = await submit(prev, form, { path: BASE, method: "POST", body: fields(form), refresh: BASE });
  if (state.error || state.warning || !res.ok) return state;
  const { id } = (await res.json()) as { id: string };
  redirect(`${BASE}/${id}`);
}

export async function editIncident(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const sir = await sirRefused(prev, form);
  if (sir) return sir;
  return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}`, method: "PATCH", body: fields(form), refresh: BASE })).state;
}

/** QA-02: reviewed, with an optional note. */
export async function reviewIncident(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}/review`, method: "POST", body: { note: text(form, "note") }, refresh: BASE })).state;
}

/** QA-03: a corrective action, as a task for one person. */
export async function addAction(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { what: text(form, "what"), assigneeId: text(form, "assigneeId"), dueOn: text(form, "dueOn") };
  return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}/actions`, method: "POST", body, refresh: BASE })).state;
}

// ---- D-102: special incident reports to a Regional Center ----

const SPECIAL = "/special-reports";
/** The day, time and person of a step, as the dialogs send them. */
const stepOf = (form: FormData) => ({ on: text(form, "on"), time: text(form, "time"), byId: text(form, "byId") });

/** QA-05: the office starts one for an incident that names an individual. */
export async function startSpecial(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}/special-report`, method: "POST", body: {}, refresh: BASE })).state;
}

/** QA-05: confirm it, say it is not needed (with the reason), or undo either. */
export async function decideSpecial(id: string, step: "confirm" | "not-needed" | "undo", prev: FormState, form: FormData): Promise<FormState> {
  const body = step === "not-needed" ? { reason: text(form, "reason") } : {};
  return (await submit(prev, form, { path: `${SPECIAL}/${encodeURIComponent(id)}/${step}`, method: "POST", body, refresh: BASE })).state;
}

/** QA-06: the first report, or the written report sent. */
export async function recordSpecial(id: string, step: "first" | "sent", prev: FormState, form: FormData): Promise<FormState> {
  const body = { ...stepOf(form), how: text(form, "how"), ref: text(form, "ref"), ...(step === "sent" ? { sentTo: form.getAll("sentTo").map(String) } : {}) };
  return (await submit(prev, form, { path: `${SPECIAL}/${encodeURIComponent(id)}/${step}`, method: "POST", body, refresh: BASE })).state;
}

/** QA-06: another agency told, or an update after the written report. */
export async function addSpecialEntry(id: string, kind: "agency" | "update", prev: FormState, form: FormData): Promise<FormState> {
  const body =
    kind === "agency"
      ? { kind, ...stepOf(form), agency: text(form, "agency"), office: text(form, "office"), number: text(form, "number") }
      : { kind, ...stepOf(form), how: text(form, "how"), note: text(form, "note") };
  return (await submit(prev, form, { path: `${SPECIAL}/${encodeURIComponent(id)}/entries`, method: "POST", body, refresh: BASE })).state;
}

/** QA-06: withdrawn, with the reason and how the center was told. */
export async function withdrawSpecial(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { ...stepOf(form), how: text(form, "how"), reason: text(form, "reason") };
  return (await submit(prev, form, { path: `${SPECIAL}/${encodeURIComponent(id)}/withdraw`, method: "POST", body, refresh: BASE })).state;
}

/** D-102 part 2: save the written report's answers. Half done is fine. */
export async function saveWritten(id: string, answers: SirWritten): Promise<{ error: string | null; view: SirWrittenView | null }> {
  const res = await api(`${SPECIAL}/${encodeURIComponent(id)}/written`, { method: "PUT", body: JSON.stringify(answers) });
  if (res.status === 400) return { error: ((await res.json()) as ApiError).error.message, view: null };
  if (!res.ok) throw new Error(`PUT ${SPECIAL}/:id/written failed with ${res.status}`);
  revalidatePath(BASE, "layout");
  return { error: null, view: (await res.json()) as SirWrittenView };
}
