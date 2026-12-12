// The AI pack (REF-08, VISIT-13, CLIENT-08), behind the agency's `ai_pack`
// switch and a model (@tendline/adapter-model). Without either, every AI route
// answers 404. Tendline's instructions and the record's words go to the model
// apart; the answer is checked against a schema and cut to size, and a bad
// answer is an error, never a guess. The model gets only the fields the task
// needs: never the client's name. Logs say which task ran and how long it
// took, never what went in or came out.
import { Hono, type Context } from "hono";
import { tenantFlags, type Db } from "@tendline/db";
import type { ModelAdapter, ModelTask } from "@tendline/adapter-model";
import { LANG_HEADER, NOTE_CHECK_LIMITS, tenantFlagOn, type AiStatus, type NoteAnswers, type NoteCheck, type NoteCheckFinding, type NoteField } from "@tendline/contracts";
import { type Env, fail } from "./http.ts";

/** The model's answer could not be used. */
export class AiFailed extends Error {}

/** The model, when this agency has the AI pack on; otherwise null. */
export async function modelFor(db: Db, tenantId: string, model: ModelAdapter | null): Promise<ModelAdapter | null> {
  if (!model) return null;
  return tenantFlagOn(await tenantFlags(db, tenantId), "ai_pack") ? model : null;
}

/** One JSON task: run it, parse it, log the time only. */
async function ask(model: ModelAdapter, task: ModelTask, system: string, input: unknown): Promise<unknown> {
  const started = Date.now();
  let ok = false;
  try {
    const text = await model.json({ task, system, input: typeof input === "string" ? input : JSON.stringify(input) });
    const parsed = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")) as unknown;
    ok = true;
    return parsed;
  } catch {
    throw new AiFailed(task);
  } finally {
    console.log(JSON.stringify({ event: "ai_task", task, model: model.name, ok, ms: Date.now() - started }));
  }
}

const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/** The reader's language for the model's words: Spanish only when the screen is in Spanish. */
export const langOf = (c: Context): "en" | "es" => (c.req.header(LANG_HEADER) === "es" ? "es" : "en");

const NOTE_CHECK_SYSTEM = (lang: "en" | "es") => `You review one session note from a behavior services visit before it is billed.
Find documentation gaps a reviewer would send back: answers too short to show what was done, no measurable data where the field asks for behavior or progress, no client response, no plan for next time, or answers that contradict each other.
Judge only the answers given against each field's label and hint. Do not invent facts. Do not name anyone.
Answer with JSON only: {"findings":[{"field":"<field key or null>","issue":"<one sentence>"}]}.
At most ${NOTE_CHECK_LIMITS.findings} findings, each under 200 characters, written in ${lang === "es" ? "Spanish" : "English"} for the reviewer. An empty list when the note has no gaps.`;

/** CLIENT-08: the gaps in one note, as suggestions. */
export async function checkNote(model: ModelAdapter, fields: readonly NoteField[], answers: NoteAnswers, lang: "en" | "es"): Promise<NoteCheck> {
  const input = {
    fields: fields.map((f) => ({ key: f.key, label: f.label, kind: f.kind, required: f.required, ...(f.hint ? { hint: f.hint } : {}), ...(f.minSentences ? { minSentences: f.minSentences } : {}) })),
    answers,
  };
  const out = (await ask(model, "note_check", NOTE_CHECK_SYSTEM(lang), input)) as { findings?: unknown };
  if (!out || !Array.isArray(out.findings)) throw new AiFailed("note_check");
  const keys = new Set(fields.map((f) => f.key));
  const findings: NoteCheckFinding[] = [];
  for (const x of out.findings.slice(0, NOTE_CHECK_LIMITS.findings) as { field?: unknown; issue?: unknown }[]) {
    if (!x || typeof x.issue !== "string" || !x.issue.trim()) continue;
    findings.push({ field: typeof x.field === "string" && keys.has(x.field) ? x.field : null, issue: cut(x.issue.trim(), NOTE_CHECK_LIMITS.issue) });
  }
  return { findings };
}

/** GET /ai/status: whether to show the AI pack's buttons. */
export function aiStatusRoutes(db: Db, model: ModelAdapter | null) {
  const r = new Hono<Env>();
  r.get("/ai/status", async (c) => c.json({ available: Boolean(await modelFor(db, c.var.tenantId, model)) } satisfies AiStatus));
  return r;
}

/** The answer when the model's reply could not be used. */
export const aiFailed = (c: Context) => fail(c, 503, "AI_FAILED", "The AI check did not work. Try again.");
