// The AI pack (REF-08, VISIT-13, CLIENT-08), behind the agency's `ai_pack`
// switch and a model (@tendline/adapter-model). Without either, every AI route
// answers 404. Tendline's instructions and the record's words go to the model
// apart; the answer is checked against a schema and cut to size, and a bad
// answer is an error, never a guess. The model gets only the fields the task
// needs: never the client's name. A trace span names the task and times it;
// nothing records what went in or came out.
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getCookie } from "hono/cookie";
import { eq } from "drizzle-orm";
import { auditEvents, getPublicBranding, tenantFlags, userPreferences, withTenant, type Db } from "@tendline/db";
import { aiPackWords, type Lang } from "@tendline/i18n";
import { withSpan } from "@tendline/telemetry";
import type { ModelAdapter, ModelTask } from "@tendline/adapter-model";
import {
  CLIENT_SERVICES,
  DOCUMENT_MAX_BYTES,
  LANG_HEADER,
  LANGUAGES,
  NOTE_CHECK_LIMITS,
  tenantFlagOn,
  type AiStatus,
  type ClientService,
  type Language,
  type NoteAnswers,
  type NoteCheck,
  type NoteCheckFinding,
  type NoteField,
  type ReferralDraft,
} from "@tendline/contracts";
import { cleanNoteAnswers } from "@tendline/domain";
import { audit } from "./audit.ts";
import { sniff } from "./documents.ts";
import { type Env, fail } from "./http.ts";
import { Invalid } from "./parse.ts";

/** The model's answer could not be used. */
export class AiFailed extends Error {}

/** The model, when this agency has the AI pack on; otherwise null. */
export async function modelFor(db: Db, tenantId: string, model: ModelAdapter | null): Promise<ModelAdapter | null> {
  if (!model) return null;
  return tenantFlagOn(await tenantFlags(db, tenantId), "ai_pack") ? model : null;
}

/** One JSON task: run it and parse it, in a span named for the task. */
async function ask(model: ModelAdapter, task: ModelTask, system: string, input: unknown): Promise<unknown> {
  const text = await withSpan(`ai ${task}`, () => model.json({ task, system, input: typeof input === "string" ? input : JSON.stringify(input) })).catch(() => {
    throw new AiFailed(task);
  });
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")) as unknown;
  } catch {
    throw new AiFailed(task);
  }
}

const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/** The reader's language for the model's words: Spanish only when the screen is in Spanish. */
export const langOf = (c: Context): "en" | "es" => (c.req.header(LANG_HEADER) === "es" ? "es" : "en");

/**
 * The language a staff member reads the app in, as the staff and consultant apps
 * work it out (NAV-12, VISIT-11): the screen's, else this device's choice (the
 * tl_lang cookie the apps forward), else their saved choice, else the agency's.
 * The AI pack answers and refuses in it.
 */
export async function readerLang(db: Db, c: Context<Env>): Promise<Lang> {
  const said = c.req.header(LANG_HEADER) ?? getCookie(c, "tl_lang");
  if (said === "en" || said === "es") return said;
  return withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles }, async (tx) => {
    const me = c.var.userId;
    const [saved] = me ? await tx.select({ language: userPreferences.language }).from(userPreferences).where(eq(userPreferences.staffId, me)) : [];
    if (saved?.language === "en" || saved?.language === "es") return saved.language as Lang;
    return null;
  }).then(async (saved) => saved ?? (c.var.host ? ((await getPublicBranding(db, c.var.host))?.defaultLanguage ?? "en") : "en"));
}

const NOTE_CHECK_SYSTEM = (lang: "en" | "es") => `You review one individual note from a behavior services visit before it is submitted.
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

const VOICE_SYSTEM = (lang: "en" | "es") => `You turn one consultant's dictation after a behavior services visit into answers for their individual note template.
Use only what the dictation says. Never invent facts. Leave out any field the dictation does not cover.
Write answers in ${lang === "es" ? "Spanish" : "English"}, in the consultant's own plain words, as complete sentences for long text fields.
For a choice field use one of its options exactly; for multi_choice, a list of its options; for behaviors and plan_steps, a list taken only from the given choices; for number, a number; for yes_no, true or false.
Answer with JSON only: {"answers":{"<field key>": <answer>}}.`;

/** VISIT-13: answers for a note's fields from a dictation. Each one is checked against its field; one that fails is left out. */
export async function draftNote(
  model: ModelAdapter,
  fields: readonly NoteField[],
  transcript: string,
  choices: { behaviors: readonly string[]; steps: readonly string[] },
  lang: "en" | "es",
): Promise<NoteAnswers> {
  const input = {
    fields: fields.map((f) => ({ key: f.key, label: f.label, kind: f.kind, ...(f.hint ? { hint: f.hint } : {}), ...(f.options ? { options: f.options } : {}) })),
    choices,
    transcript,
  };
  const out = (await ask(model, "voice_note", VOICE_SYSTEM(lang), input)) as { answers?: unknown };
  if (!out || !out.answers || typeof out.answers !== "object" || Array.isArray(out.answers)) throw new AiFailed("voice_note");
  const given = out.answers as Record<string, unknown>;
  const answers: NoteAnswers = {};
  for (const f of fields) {
    if (!(f.key in given)) continue;
    let v = given[f.key];
    // Plan fields take only the plan's own behaviors and steps.
    if (f.kind === "behaviors" || f.kind === "plan_steps") {
      const allowed = f.kind === "behaviors" ? choices.behaviors : choices.steps;
      v = Array.isArray(v) ? v.filter((x) => typeof x === "string" && allowed.includes(x)) : undefined;
      if (!(v as string[] | undefined)?.length) continue;
    }
    try {
      Object.assign(answers, cleanNoteAnswers([f], { [f.key]: v }));
    } catch (e) {
      // An answer the field can't take (cleanNoteAnswers says why) is left for the consultant; anything else is a fault.
      if (!(e instanceof Error) || !e.message) throw e;
    }
  }
  return answers;
}

/** How much of a referral's text goes to the model: a referral is a few pages. */
const REFERRAL_TEXT_MAX = 30_000;

const REFERRAL_SYSTEM = `You read one Regional Center referral for behavior services and copy facts from it into fields.
Copy only what the document says. Never guess. Use null for anything it does not say.
Answer with JSON only, with exactly these keys:
{"firstName","lastName","dob" (YYYY-MM-DD),"uci" (7 digits),"language" (one of: ${LANGUAGES.join(", ")}),"service" (one of: ${CLIENT_SERVICES.join(", ")}),
"reason","behaviors","diagnosis","school","guardianName","guardianPhone","coordinatorName","coordinatorPhone","coordinatorEmail"}.
"reason" is why the client was referred, in the document's words, at most 4 sentences. "behaviors" is the behaviors of concern, how often and where.`;

const LIMITS: Record<keyof ReferralDraft, number> = {
  firstName: 80, lastName: 80, dob: 10, uci: 7, language: 4, service: 12, reason: 4000, behaviors: 2000, diagnosis: 300,
  school: 200, guardianName: 120, guardianPhone: 40, coordinatorName: 120, coordinatorPhone: 40, coordinatorEmail: 200,
};

/** A real calendar day in the past, as YYYY-MM-DD; null for anything else. */
function pastDay(v: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!));
  return d.getUTCDate() === +m[3]! && d.getTime() < Date.now() && +m[1]! > 1900 ? v : null;
}

/** REF-08: the fields of a referral, from its text. Each one checked, or null. */
export async function extractReferral(model: ModelAdapter, text: string): Promise<ReferralDraft> {
  const out = await ask(model, "referral_extract", REFERRAL_SYSTEM, text.slice(0, REFERRAL_TEXT_MAX));
  if (!out || typeof out !== "object" || Array.isArray(out)) throw new AiFailed("referral_extract");
  const o = out as Record<string, unknown>;
  const str = (k: keyof ReferralDraft): string | null => {
    const v = o[k];
    if (typeof v !== "string" && typeof v !== "number") return null;
    const t = String(v).replace(/\s+/g, " ").trim();
    return t ? cut(t, LIMITS[k]) : null;
  };
  const uci = str("uci")?.replace(/\D/g, "") ?? null;
  const email = str("coordinatorEmail");
  const language = str("language");
  const service = str("service");
  const dob = str("dob");
  return {
    firstName: str("firstName"),
    lastName: str("lastName"),
    dob: dob ? pastDay(dob) : null,
    uci: uci && uci.length === 7 ? uci : null,
    language: language && (LANGUAGES as readonly string[]).includes(language) ? (language as Language) : null,
    service: service && (CLIENT_SERVICES as readonly string[]).includes(service) ? (service as ClientService) : null,
    reason: str("reason"),
    behaviors: str("behaviors"),
    diagnosis: str("diagnosis"),
    school: str("school"),
    guardianName: str("guardianName"),
    guardianPhone: str("guardianPhone"),
    coordinatorName: str("coordinatorName"),
    coordinatorPhone: str("coordinatorPhone"),
    coordinatorEmail: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null,
  };
}

/** The AI pack's own routes. Each one is 404 without the agency's switch and a model. */
export function aiRoutes(db: Db, model: ModelAdapter | null) {
  const r = new Hono<Env>();

  // Whether to show the AI pack's buttons.
  r.get("/ai/status", async (c) => c.json({ available: Boolean(await modelFor(db, c.var.tenantId, model)) } satisfies AiStatus));

  // REF-08: a referral PDF read into the Add referral form's fields. Nothing is
  // saved and the PDF is not kept: staff check each field and save the form.
  r.post(
    "/ai/referral-extract",
    bodyLimit({ maxSize: DOCUMENT_MAX_BYTES + 64 * 1024, onError: async (c) => fail(c, 400, "TOO_LARGE", aiPackWords(await readerLang(db, c)).tooLarge) }),
    async (c) => {
      const ai = await modelFor(db, c.var.tenantId, model);
      if (!ai) return fail(c, 404, "NOT_FOUND", "Not found");
      const w = aiPackWords(await readerLang(db, c));
      const form = await c.req.parseBody().catch(() => null);
      const file = form?.file;
      if (!(file instanceof File)) throw new Invalid(w.choosePdf);
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (sniff(bytes) !== "application/pdf") throw new Invalid(w.choosePdf);
      try {
        const text = await withSpan("ai document_text", () => ai.documentText({ bytes })).catch(() => {
          throw new AiFailed("document_text");
        });
        if (!text.trim()) throw new Invalid(w.pdfNoWords);
        const draft = await extractReferral(ai, text);
        // The PDF names a person: reading it is recorded, with no referral yet.
        await withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles }, (tx) =>
          tx.insert(auditEvents).values(audit(c, "view", "referral", null, null, { aiRead: true, fields: Object.values(draft).filter((v) => v !== null).length })),
        );
        return c.json(draft);
      } catch (e) {
        if (e instanceof AiFailed) return fail(c, 503, "AI_FAILED", w.pdfFailed);
        throw e;
      }
    },
  );

  return r;
}

/** The answer when the model's reply could not be used. */
export const aiFailed = (c: Context, lang: Lang) => fail(c, 503, "AI_FAILED", aiPackWords(lang).checkFailed);
