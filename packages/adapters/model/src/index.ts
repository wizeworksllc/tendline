// AI models for the AI pack (REF-08, VISIT-13, CLIENT-08), behind the per-agency
// `ai_pack` switch. Any provider that signs a BAA plugs in here; no provider
// is chosen yet, so production has none and the AI pack stays off. Tests and
// laptops use the test model: it answers each task in the shape the task asks
// for, from simple rules, so the screens can be tried without a provider.
// The API checks every answer against its own schema; nothing here is trusted.

/** The three jobs the AI pack does. Each has its own instructions and answer shape in the API. */
export type ModelTask = "note_check" | "referral_extract" | "voice_note";

export interface JsonRequest {
  task: ModelTask;
  /** Tendline's own instructions. Never mixed with the person's words. */
  system: string;
  /** The person's words and the record's facts, as given to the model. */
  input: string;
}

export interface ModelAdapter {
  /** Short name for the operator and for logs ("test" or a provider). */
  readonly name: string;
  /** One JSON answer as text. The caller parses and checks it. */
  json(req: JsonRequest): Promise<string>;
  /** Speech to text. */
  transcribe(req: { audio: Uint8Array; contentType: string; language: "en" | "es" }): Promise<string>;
  /** The text of a PDF, read from the page images when it has no text layer. */
  documentText(req: { bytes: Uint8Array }): Promise<string>;
}

const sentences = (s: string) => s.split(/[.!?](?:\s|$)/).filter((x) => /[^\s.!?]/.test(x)).length;

/** The test model's note check: a long answer of fewer than 3 sentences, or a behavior answer with no number. */
function testNoteCheck(input: string): string {
  const { fields, answers } = JSON.parse(input) as { fields: { key: string; label: string; kind: string }[]; answers: Record<string, unknown> };
  const findings: { field: string | null; issue: string }[] = [];
  for (const f of fields) {
    const a = answers[f.key];
    if (f.kind === "long_text" && typeof a === "string" && sentences(a) < 3) {
      findings.push({ field: f.key, issue: `${f.label} is short. Say what was done, how the client responded, and what comes next.` });
    }
    if (f.kind === "long_text" && typeof a === "string" && /behavio/i.test(f.label) && !/\d/.test(a)) {
      findings.push({ field: f.key, issue: `${f.label} gives no count or length for the behavior.` });
    }
  }
  return JSON.stringify({ findings });
}

/** The test model's referral reading: "Label: value" lines. */
function testReferral(input: string): string {
  const line = (label: RegExp) => input.split(/\r?\n/).find((l) => label.test(l))?.split(":").slice(1).join(":").trim() || null;
  return JSON.stringify({
    firstName: line(/^\s*(client )?first name\s*:/i),
    lastName: line(/^\s*(client )?last name\s*:/i),
    dob: line(/^\s*(date of birth|dob)\s*:/i),
    uci: line(/^\s*uci\b[^:]*:/i),
    guardianName: line(/^\s*(guardian|parent)( name)?\s*:/i),
    guardianPhone: line(/^\s*(guardian |parent )phone\s*:/i),
    coordinatorName: line(/^\s*(service )?coordinator( name)?\s*:/i),
    coordinatorPhone: line(/^\s*coordinator phone\s*:/i),
    coordinatorEmail: line(/^\s*coordinator email\s*:/i),
    reason: line(/^\s*(reason|reason for referral|concerns?)\s*:/i),
    behaviors: line(/^\s*behaviou?rs?( of concern)?\s*:/i),
    diagnosis: line(/^\s*diagnos[ie]s\s*:/i),
  });
}

/** The test model's voice note: the whole transcript in the first long text field. */
function testVoiceNote(input: string): string {
  const { fields, transcript } = JSON.parse(input) as { fields: { key: string; kind: string }[]; transcript: string };
  const first = fields.find((f) => f.kind === "long_text");
  return JSON.stringify({ answers: first ? { [first.key]: transcript } : {} });
}

/** Tests and laptops. Each part can be replaced for one test. */
export function testModel(over: Partial<Pick<ModelAdapter, "json" | "transcribe" | "documentText">> = {}): ModelAdapter & { calls: JsonRequest[] } {
  const calls: JsonRequest[] = [];
  return {
    name: "test",
    calls,
    async json(req) {
      calls.push(req);
      if (over.json) return over.json(req);
      if (req.task === "note_check") return testNoteCheck(req.input);
      if (req.task === "referral_extract") return testReferral(req.input);
      return testVoiceNote(req.input);
    },
    transcribe:
      over.transcribe ??
      (async ({ language }) =>
        language === "es"
          ? "Trabajamos en pedir ayuda con palabras. Lo hizo 4 veces sin apoyo. Practicaremos en la tienda la próxima vez."
          : "We worked on asking for help with words. He did it 4 times without prompts. Next time we practice at the store."),
    documentText: over.documentText ?? (async ({ bytes }) => new TextDecoder("latin1").decode(bytes)),
  };
}

/**
 * MODEL_DRIVER=test: the test model (never in production). No driver: null,
 * and the AI pack stays off. A real provider is added here once one signs a BAA.
 */
export function modelFromEnv(env: Record<string, string | undefined>): ModelAdapter | null {
  if (env.MODEL_DRIVER === "test") {
    if (env.NODE_ENV === "production") throw new Error("MODEL_DRIVER=test is for development only");
    return testModel();
  }
  if (env.MODEL_DRIVER) throw new Error(`MODEL_DRIVER=${env.MODEL_DRIVER} is not a known model`);
  return null;
}
