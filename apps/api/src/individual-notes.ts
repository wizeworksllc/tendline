// Individual notes (VISIT-07, VISIT-09, VISIT-24, VISIT-25, D-128). The
// consultant writes a visit's note on its template, and someone on an
// individual's team writes a note with no visit on one of the agency's templates. It is a draft, saved by itself and with Save draft,
// until its writer submits it; then it never changes. A note is clinical: it is
// never reviewed or approved and never decides what is billed. The visit's
// service log is submitted on its own (visit-submit.ts). A correction to a
// submitted note is an addendum under it, by its writer. A note names a client,
// so every read and change is audited.
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, getTableColumns, inArray, sql } from "drizzle-orm";
import { auditEvents, clients, noteAddenda, noteTemplates, plans, individualNotes, staff, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { CLIENT_SERVICES, NOTE_ADDENDUM_LIMIT, PLAN_TYPES, ROLE_ACCESS, VISIT_OPEN_STATUSES, VOICE_NOTE_LIMITS, VOICE_NOTE_TYPES, type NoteAddendum, type NoteAnswers, type VoiceNoteResult, type ClientService, type IndividualNoteDraft, type NoteLock, type NoteTemplate, type PlanRow, type PlanStep, type IndividualNote, type IndividualNotePage, type StaffRole, type VisitSummary } from "@tendline/contracts";
import { cleanNoteAnswers, shortFields, unansweredFields } from "@tendline/domain";
import type { ModelAdapter } from "@tendline/adapter-model";
import { AiFailed, aiFailed, checkNote, draftNote, modelFor, readerLang } from "./ai.ts";
import { aiPackWords, terms } from "@tendline/i18n";
import { bodyLimit } from "hono/body-limit";
import { withSpan } from "@tendline/telemetry";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { Invalid } from "./parse.ts";
import { Forbidden } from "./content.ts";
import { historyOf, rowsQuery, summaryOut } from "./visits.ts";
import { dayOf, local, split } from "./time.ts";

type TemplateRow = typeof noteTemplates.$inferSelect & { savedOn: string };
type NoteRow = typeof individualNotes.$inferSelect & { saved: string | null; submitted: string | null; submitterName: string | null };

const templateOut = (t: TemplateRow): NoteTemplate => ({
  id: t.id,
  service: t.service,
  name: t.name,
  version: t.version,
  fields: t.fields,
  savedOn: t.savedOn,
  savedBy: null,
});

const noteOut = (n: NoteRow): IndividualNote => ({
  id: n.id,
  version: n.version,
  answers: n.answers,
  savedAt: split(n.saved)!,
  submittedAt: split(n.submitted),
  submittedBy: n.submittedBy && n.submitterName ? { id: n.submittedBy, name: n.submitterName } : null,
  aiDrafted: n.aiDrafted,
});

/** Who reads whole individual notes. Billing reads none (D-128). */
export const readsWholeNote = (roles: readonly StaffRole[]): boolean =>
  roles.some((role) => ROLE_ACCESS.individual_notes[role]?.can.includes("read") ?? false);

/** Who writes individual notes: their own, about the individuals they work with. */
export const writesNote = (roles: readonly StaffRole[]): boolean =>
  roles.some((role) => ROLE_ACCESS.individual_notes[role]?.can.includes("write") ?? false);

/** VISIT-24: on the individual's team now, as their BCBA or on the team list. Only they write a note with no visit. */
export async function onTeam(tx: Tx, me: string, clientId: string): Promise<boolean> {
  const rows = await tx.execute(sql`
    select 1 from app.clients c
     where c.id = ${clientId}
       and (c.bcba_id = ${me} or exists (
         select 1 from app.client_team t
          where t.client_id = c.id and t.staff_id = ${me} and (t.ended_on is null or t.ended_on > current_date)))`);
  return rows.length > 0;
}

/** The newest version of each service's template, in the services' order. */
async function currentTemplates(tx: Tx): Promise<TemplateRow[]> {
  const rows = await tx
    .selectDistinctOn([noteTemplates.service], { ...getTableColumns(noteTemplates), savedOn: sql<string>`${dayOf(noteTemplates.createdAt)}` })
    .from(noteTemplates)
    .orderBy(noteTemplates.service, desc(noteTemplates.version));
  return rows.sort((a, b) => CLIENT_SERVICES.indexOf(a.service) - CLIENT_SERVICES.indexOf(b.service));
}

/** VISIT-24: the templates this person may start a note on about this individual. None when they may not write one. */
export async function startableTemplates(tx: Tx, me: string, roles: readonly StaffRole[], clientId: string): Promise<TemplateRow[]> {
  if (!writesNote(roles) || !(await onTeam(tx, me, clientId))) return [];
  return currentTemplates(tx);
}

/** The addenda under a note, oldest first (VISIT-25). */
export async function addendaOf(tx: Tx, noteId: string): Promise<NoteAddendum[]> {
  const rows = await tx
    .select({ id: noteAddenda.id, body: noteAddenda.body, at: local(noteAddenda.createdAt), by: { id: staff.id, name: staff.name } })
    .from(noteAddenda)
    .innerJoin(staff, eq(staff.id, noteAddenda.createdBy))
    .where(eq(noteAddenda.noteId, noteId))
    .orderBy(asc(noteAddenda.createdAt), asc(noteAddenda.id));
  return rows.map((r) => ({ ...r, at: split(r.at)! }));
}

export interface Loaded {
  visit: VisitSummary;
  note: NoteRow | null;
  template: TemplateRow | null;
  lock: NoteLock | null;
}

/** The visit's note: its newest version and the template it is on, and why it cannot change (VISIT-07). */
export async function load(tx: Tx, id: string): Promise<Loaded | null> {
  const [row] = await rowsQuery(tx, eq(visits.id, id));
  if (!row) return null;
  const visit = summaryOut(row);
  const submitter = sql<string | null>`(select s.name from ${staff} s where s.id = ${individualNotes.submittedBy})`;
  const [note = null] = await tx
    .select({ n: individualNotes, saved: local(individualNotes.updatedAt), submitted: local(sql`${individualNotes.submittedAt}`), submitterName: submitter })
    .from(individualNotes)
    .where(eq(individualNotes.visitId, id))
    .orderBy(desc(individualNotes.version))
    .limit(1)
    .then((r) => r.map((x) => ({ ...x.n, saved: x.saved, submitted: x.submitted, submitterName: x.submitterName })));
  // A note keeps the template version it was started on; a new note takes the current one.
  const [template = null] = note
    ? await tx.select({ ...getTableColumns(noteTemplates), savedOn: sql<string>`${dayOf(noteTemplates.createdAt)}` }).from(noteTemplates).where(eq(noteTemplates.id, note.templateId))
    : visit.service.kind
      ? await tx
          .select({ ...getTableColumns(noteTemplates), savedOn: sql<string>`${dayOf(noteTemplates.createdAt)}` })
          .from(noteTemplates)
          .where(eq(noteTemplates.service, visit.service.kind))
          .orderBy(desc(noteTemplates.version))
          .limit(1)
      : [];
  let lock: NoteLock | null = null;
  if (!note && !visit.service.kind) lock = "no_kind";
  else if (!template) lock = "no_template";
  else if (note?.submittedAt) lock = "submitted";
  else if (visit.status === "scheduled") lock = "not_started";
  else if (visit.status === "cancelled") lock = "closed";
  return { visit, note, template, lock };
}

/**
 * D-140: what was recorded in a visit (behaviors and goals) belongs with its
 * note, not its service log. It can change while the visit is open, and after
 * that until the note is submitted. A visit with no note to write closes it.
 */
export async function recordLocked(tx: Tx, visitId: string, status: VisitSummary["status"]): Promise<boolean> {
  if ((VISIT_OPEN_STATUSES as readonly string[]).includes(status)) return false;
  if (status === "cancelled" || status === "missed") return true;
  return (await load(tx, visitId))?.lock !== null;
}

/** Target behaviors from the client's newest final plan that lists them. */
export async function targetBehaviors(tx: Tx, clientId: string): Promise<string[]> {
  const finals = await tx
    .select({ sections: plans.sections, content: plans.content })
    .from(plans)
    .where(and(eq(plans.clientId, clientId), eq(plans.status, "final")))
    .orderBy(desc(plans.finalAt));
  for (const p of finals) {
    const keys = p.sections.filter((s) => s.kind === "rows" && s.targets).map((s) => s.key);
    const labels = keys.flatMap((k) => ((p.content[k] ?? []) as PlanRow[]).map((r) => r.label.trim())).filter(Boolean);
    if (labels.length) return [...new Set(labels)];
  }
  return [];
}

/**
 * The steps to follow in a visit: the first steps section of the client's
 * newest final plan of the same kind as the service (a crisis visit: the crisis
 * plan's de-escalation steps). Null when there is none.
 */
export async function finalPlanSteps(tx: Tx, clientId: string, service: ClientService | null) {
  const type = PLAN_TYPES.find((t) => t === service);
  if (!type) return null;
  const [p] = await tx
    .select({ id: plans.id, version: plans.version, sections: plans.sections, content: plans.content })
    .from(plans)
    .where(and(eq(plans.clientId, clientId), eq(plans.type, type), eq(plans.status, "final")))
    .orderBy(desc(plans.finalAt))
    .limit(1);
  const section = p?.sections.find((s) => s.kind === "steps");
  const steps = section ? ((p!.content[section.key] ?? []) as PlanStep[]).filter((x) => x.title.trim()) : [];
  return section && steps.length ? { id: p!.id, version: p!.version, title: section.title, steps } : null;
}

/** VISIT-07: what a note's plan fields pick from, for this individual and service. */
async function choicesFor(tx: Tx, clientId: string, service: ClientService | null): Promise<{ behaviors: string[]; steps: string[] }> {
  const [behaviors, steps] = await Promise.all([targetBehaviors(tx, clientId), finalPlanSteps(tx, clientId, service)]);
  return { behaviors, steps: [...new Set(steps?.steps.map((s) => s.title.trim()) ?? [])] };
}
const planChoices = (tx: Tx, v: VisitSummary) => choicesFor(tx, v.client.id, v.service.kind);

/** The fields to answer before a note is submitted, in the words the app shows. */
function readyToSubmit(fields: NoteTemplate["fields"], answers: NoteAnswers, choices: { behaviors: string[]; steps: string[] }) {
  const missing = unansweredFields(fields, answers, choices);
  if (missing.length) throw new Invalid(`Answer ${missing.map((f) => f.label).join(", ")} before you submit`);
  const short = shortFields(fields, answers);
  if (short.length) throw new Invalid(short.map((f) => `Write at least ${f.minSentences} sentences in ${f.label} before you submit`).join(". "));
}

interface Draft {
  note: NoteRow;
  client: IndividualNoteDraft["client"];
  template: TemplateRow;
}

/** VISIT-24: one note by its own ID, with whom it is about and its template. Null when the reader does not see it. */
async function loadDraft(tx: Tx, id: string): Promise<Draft | null> {
  const submitter = sql<string | null>`(select s.name from ${staff} s where s.id = ${individualNotes.submittedBy})`;
  const [found] = await tx
    .select({
      n: individualNotes,
      saved: local(individualNotes.updatedAt),
      submitted: local(sql`${individualNotes.submittedAt}`),
      submitterName: submitter,
      client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName },
    })
    .from(individualNotes)
    .innerJoin(clients, eq(clients.id, individualNotes.clientId))
    .where(eq(individualNotes.id, id));
  if (!found) return null;
  const [template] = await tx
    .select({ ...getTableColumns(noteTemplates), savedOn: sql<string>`${dayOf(noteTemplates.createdAt)}` })
    .from(noteTemplates)
    .where(eq(noteTemplates.id, found.n.templateId));
  return { note: { ...found.n, saved: found.saved, submitted: found.submitted, submitterName: found.submitterName }, client: found.client, template: template! };
}

async function draftOut(tx: Tx, d: { note: NoteRow | null; client: Draft["client"]; template: TemplateRow }): Promise<IndividualNoteDraft> {
  return {
    id: d.note?.id ?? null,
    client: d.client,
    visitId: d.note?.visitId ?? null,
    template: templateOut(d.template),
    note: d.note ? noteOut(d.note) : null,
    ...(await choicesFor(tx, d.client.id, d.template.service)),
    lock: d.note?.submittedAt ? "submitted" : null,
  };
}

const NOT_ON_TEAM = "Only people on this individual's team write a note about them";

async function page(tx: Tx, l: Loaded, me: string | null | undefined): Promise<IndividualNotePage> {
  return {
    visit: l.visit,
    template: l.template ? templateOut(l.template) : null,
    note: l.note ? noteOut(l.note) : null,
    ...(await planChoices(tx, l.visit)),
    lock: l.lock,
    sentBack: l.visit.status === "sent_back" ? ((await historyOf(tx, l.visit.id)).findLast((e) => e.decision === "sent_back") ?? null) : null,
    addenda: l.note?.submittedAt ? await addendaOf(tx, l.note.id) : [],
    mine: l.visit.staff.id === me,
  };
}

/** Where a visit's note stands, for the service logs list: none yet, a draft, or submitted (VISIT-19). */
export async function noteStateOf(tx: Tx, visitIds: string[]): Promise<Map<string, "draft" | "submitted">> {
  if (!visitIds.length) return new Map();
  const rows = await tx
    .selectDistinctOn([individualNotes.visitId], { visitId: individualNotes.visitId, submittedAt: individualNotes.submittedAt })
    .from(individualNotes)
    .where(inArray(individualNotes.visitId, visitIds))
    .orderBy(individualNotes.visitId, desc(individualNotes.version));
  return new Map(rows.map((r) => [r.visitId!, r.submittedAt ? "submitted" : "draft"] as const));
}

/** Why the note can't change, in the words the consultant app shows. */
const LOCKED = terms("en").noteLock;
/** The editable note, or a refusal naming why not. Only the visit's own consultant writes its note. */
function writable(c: Context<Env>, l: Loaded): asserts l is Loaded & { template: TemplateRow } {
  if (l.lock) throw new Invalid(LOCKED[l.lock]);
  if (c.var.userId && c.var.userId !== l.visit.staff.id) throw new Invalid(`Only ${l.visit.staff.name}, who did this visit, can write its note`);
}

export function individualNoteRoutes(db: Db, model: ModelAdapter | null = null) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const visitId = (c: Context<Env>) => {
    const id = c.req.param("id");
    return id && UUID.test(id) ? id : null;
  };

  r.get("/visits/:id/note", async (c) => {
    const id = visitId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const body = await inTenant(c, async (tx) => {
      const l = await load(tx, id);
      if (!l) return null;
      await tx.insert(auditEvents).values(audit(c, "view", "visit", id, l.visit.client.id, { note: true }));
      return page(tx, l, c.var.userId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // CLIENT-08 (AI pack): the note's documentation gaps, as suggestions for the
  // reader. Nothing is saved; the read is audited like any read of the note.
  r.post("/visits/:id/note/check", async (c) => {
    const ai = await modelFor(db, c.var.tenantId, model);
    const id = visitId(c);
    if (!ai || !id) return fail(c, 404, "NOT_FOUND", "Not found");
    const l = await inTenant(c, async (tx) => {
      const l = await load(tx, id);
      if (!l?.note || !l.template) return null;
      await tx.insert(auditEvents).values(audit(c, "view", "visit", id, l.visit.client.id, { note: l.note.version, aiCheck: true }));
      return l;
    });
    if (!l?.note || !l.template) return fail(c, 404, "NOT_FOUND", "Not found");
    const lang = await readerLang(db, c);
    try {
      return c.json(await checkNote(ai, l.template.fields, l.note.answers, lang));
    } catch (e) {
      if (e instanceof AiFailed) return aiFailed(c, lang);
      throw e;
    }
  });

  /** Save the note's answers: a new row for a first draft, else the draft row. */
  const store = async (c: Context<Env>, tx: Tx, l: Loaded & { template: TemplateRow }, answers: NoteAnswers, aiDrafted = false) => {
    const id = l.visit.id;
    const by = c.var.userId;
    // VISIT-06: a save made offline keeps the moment it happened, not the moment it was sent.
    const when = c.var.replayAt ?? new Date();
    const marked = aiDrafted ? { aiDrafted: true } : {};
    const version = l.note?.version ?? 1;
    if (!l.note) {
      await tx.insert(individualNotes).values({ clientId: l.visit.client.id, visitId: id, version, templateId: l.template.id, answers, createdAt: when, updatedAt: when, createdBy: by, updatedBy: by, ...marked });
    } else {
      await tx.update(individualNotes).set({ answers, updatedAt: when, updatedBy: by, ...marked }).where(eq(individualNotes.id, l.note.id));
    }
    await tx
      .insert(auditEvents)
      .values(audit(c, l.note ? "update" : "create", "visit", id, l.visit.client.id, { note: version, fields: Object.keys(answers), ...(aiDrafted ? { voice: true } : {}) }));
    return page(tx, (await load(tx, id))!, c.var.userId);
  };

  // VISIT-07: the draft as it stands. The app sends it a moment after each change, and when Save draft is pressed.
  r.put("/visits/:id/note", async (c) => {
    const id = visitId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const raw = ((await c.req.json().catch(() => null)) ?? {}) as { answers?: unknown };
    const body = await inTenant(c, async (tx) => {
      const l = await load(tx, id);
      if (!l) return null;
      writable(c, l);
      let answers;
      try {
        answers = cleanNoteAnswers(l.template.fields, raw.answers);
      } catch (e) {
        throw new Invalid((e as Error).message);
      }
      return store(c, tx, l, answers);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // VISIT-13 (AI pack): the consultant dictates; the words fill the note's empty
  // fields, never one already answered, and the note is marked AI drafted. The
  // recording is not kept and its words are not stored apart from the answers.
  r.post(
    "/visits/:id/note/voice",
    bodyLimit({ maxSize: VOICE_NOTE_LIMITS.bytes + 64 * 1024, onError: (c) => fail(c, 400, "TOO_LARGE", "The recording is too long. Keep it under 5 minutes.") }),
    async (c) => {
      const ai = await modelFor(db, c.var.tenantId, model);
      const id = visitId(c);
      if (!ai || !id) return fail(c, 404, "NOT_FOUND", "Not found");
      const w = aiPackWords(await readerLang(db, c));
      const form = await c.req.parseBody().catch(() => null);
      const audio = form?.audio;
      if (!(audio instanceof File) || !audio.size) throw new Invalid(w.recordFirst);
      const contentType = audio.type.split(";")[0]!.trim();
      if (!(VOICE_NOTE_TYPES as readonly string[]).includes(contentType)) throw new Invalid(w.voiceFormat);
      const language = form?.language === "es" ? "es" : "en";
      // Before the model runs: the visit exists and this person may write its note.
      const before = await inTenant(c, async (tx) => {
        const l = await load(tx, id);
        if (!l) return null;
        writable(c, l);
        // PLAT-03: the recording is about to go to the AI service, whatever comes back.
        await tx.insert(auditEvents).values(audit(c, "share", "visit", id, l.visit.client.id, { voice: true }));
        return { fields: l.template.fields, choices: await planChoices(tx, l.visit) };
      });
      if (!before) return fail(c, 404, "NOT_FOUND", "Not found");
      let drafted: NoteAnswers;
      try {
        const bytes = new Uint8Array(await audio.arrayBuffer());
        const transcript = await withSpan("ai transcribe", () => ai.transcribe({ audio: bytes, contentType, language })).catch(() => {
          throw new AiFailed("transcribe");
        });
        if (!transcript.trim()) throw new Invalid(w.noWordsHeard);
        drafted = await draftNote(ai, before.fields, transcript, before.choices, language);
      } catch (e) {
        if (e instanceof AiFailed) return aiFailed(c, language);
        throw e;
      }
      const body = await inTenant(c, async (tx): Promise<VoiceNoteResult | null> => {
        const l = await load(tx, id);
        if (!l) return null;
        writable(c, l);
        const current = l.note?.answers ?? {};
        const filled = Object.keys(drafted).filter((k) => current[k] === undefined);
        if (!filled.length) return { page: await page(tx, l, c.var.userId), filled };
        const answers = { ...current, ...Object.fromEntries(filled.map((k) => [k, drafted[k]!])) };
        return { page: await store(c, tx, l, answers, true), filled };
      });
      return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
    },
  );

  // VISIT-09: submit the note. It locks for good; nothing about the visit changes (D-128).
  r.post("/visits/:id/note/submit", async (c) => {
    const id = visitId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const body = await inTenant(c, async (tx) => {
      const l = await load(tx, id);
      if (!l) return null;
      writable(c, l);
      if (!l.note) throw new Invalid("Write the note before you submit it");
      readyToSubmit(l.template.fields, l.note.answers, await planChoices(tx, l.visit));
      const now = new Date();
      await tx.update(individualNotes).set({ submittedAt: now, submittedBy: c.var.userId, updatedAt: now, updatedBy: c.var.userId }).where(eq(individualNotes.id, l.note.id));
      await tx.insert(auditEvents).values(audit(c, "sign", "visit", id, l.visit.client.id, { note: l.note.version, submitted: true }));
      return page(tx, (await load(tx, id))!, c.var.userId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // VISIT-24 (D-128): a note about an individual with no visit, by someone on their team.
  const noteId = visitId;
  const answersOf = (fields: NoteTemplate["fields"], raw: unknown) => {
    try {
      return cleanNoteAnswers(fields, raw);
    } catch (e) {
      throw new Invalid((e as Error).message);
    }
  };
  /** The template to start a note on, when the reader may write one about this individual. */
  const startOn = async (c: Context<Env>, tx: Tx, clientId: string, templateId: string | undefined) => {
    const [client] = await tx.select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName }).from(clients).where(eq(clients.id, clientId));
    if (!client) return null;
    const templates = await startableTemplates(tx, c.var.userId!, c.var.roles, clientId);
    if (!templates.length) throw new Forbidden(NOT_ON_TEAM);
    const template = templates.find((t) => t.id === templateId) ?? (templateId ? null : templates.length === 1 ? templates[0]! : null);
    if (!template) throw new Invalid("Pick one of the agency's note templates");
    return { client, template };
  };
  /** A draft with no visit that the reader wrote and may still change. */
  const ownDraft = async (c: Context<Env>, tx: Tx, d: Draft | null): Promise<Draft | null> => {
    if (!d || d.note.createdBy !== c.var.userId) return null;
    if (d.note.visitId) throw new Invalid("Change a visit's note from the visit");
    if (d.note.submittedAt) throw new Invalid(LOCKED.submitted);
    if (!(await onTeam(tx, c.var.userId!, d.client.id))) throw new Forbidden(NOT_ON_TEAM);
    return d;
  };

  r.get("/me/clients/:id/notes/new", async (c) => {
    const id = visitId(c);
    if (!id || !c.var.userId) return fail(c, 404, "NOT_FOUND", "Not found");
    const body = await inTenant(c, async (tx) => {
      const start = await startOn(c, tx, id, c.req.query("template"));
      if (!start) return null;
      await tx.insert(auditEvents).values(audit(c, "view", "individual_note", null, id, { new: true }));
      return draftOut(tx, { note: null, ...start });
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  r.post("/me/clients/:id/notes", async (c) => {
    const id = visitId(c);
    if (!id || !c.var.userId) return fail(c, 404, "NOT_FOUND", "Not found");
    if (!writesNote(c.var.roles)) return fail(c, 403, "FORBIDDEN", "Your role does not write individual notes");
    const raw = ((await c.req.json().catch(() => null)) ?? {}) as { templateId?: unknown; answers?: unknown };
    const body = await inTenant(c, async (tx) => {
      const start = await startOn(c, tx, id, typeof raw.templateId === "string" ? raw.templateId : "");
      if (!start) return null;
      const answers = answersOf(start.template.fields, raw.answers);
      const by = c.var.userId;
      const [made] = await tx
        .insert(individualNotes)
        .values({ clientId: id, visitId: null, version: 1, templateId: start.template.id, answers, createdBy: by, updatedBy: by })
        .returning({ id: individualNotes.id });
      await tx.insert(auditEvents).values(audit(c, "create", "individual_note", made!.id, id, { fields: Object.keys(answers) }));
      return draftOut(tx, (await loadDraft(tx, made!.id))!);
    });
    return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // The writer's own note by its ID. A visit's note says which visit, to be written there.
  r.get("/notes/:id", async (c) => {
    const id = noteId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const body = await inTenant(c, async (tx) => {
      const d = await loadDraft(tx, id);
      if (!d || d.note.createdBy !== c.var.userId) return null;
      await tx.insert(auditEvents).values(audit(c, "view", "individual_note", id, d.client.id, {}));
      return draftOut(tx, d);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  r.put("/notes/:id", async (c) => {
    const id = noteId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const raw = ((await c.req.json().catch(() => null)) ?? {}) as { answers?: unknown };
    const body = await inTenant(c, async (tx) => {
      const d = await ownDraft(c, tx, await loadDraft(tx, id));
      if (!d) return null;
      const answers = answersOf(d.template.fields, raw.answers);
      await tx.update(individualNotes).set({ answers, updatedAt: new Date(), updatedBy: c.var.userId }).where(eq(individualNotes.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "individual_note", id, d.client.id, { fields: Object.keys(answers) }));
      return draftOut(tx, (await loadDraft(tx, id))!);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  r.post("/notes/:id/submit", async (c) => {
    const id = noteId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const body = await inTenant(c, async (tx) => {
      const d = await ownDraft(c, tx, await loadDraft(tx, id));
      if (!d) return null;
      readyToSubmit(d.template.fields, d.note.answers, await choicesFor(tx, d.client.id, d.template.service));
      const now = new Date();
      await tx.update(individualNotes).set({ submittedAt: now, submittedBy: c.var.userId, updatedAt: now, updatedBy: c.var.userId }).where(eq(individualNotes.id, id));
      await tx.insert(auditEvents).values(audit(c, "sign", "individual_note", id, d.client.id, { submitted: true }));
      return draftOut(tx, (await loadDraft(tx, id))!);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // VISIT-25: the writer adds a dated addendum under a submitted note. The note never changes.
  r.post("/notes/:id/addenda", async (c) => {
    const id = noteId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const raw = ((await c.req.json().catch(() => null)) ?? {}) as { body?: unknown };
    const text = typeof raw.body === "string" ? raw.body.trim() : "";
    const body = await inTenant(c, async (tx) => {
      const d = await loadDraft(tx, id);
      if (!d) return null;
      if (!d.note.submittedAt) throw new Invalid("Change the note itself: it is not submitted yet");
      if (d.note.submittedBy !== c.var.userId) throw new Forbidden("Only the note's writer adds an addendum");
      if (!text) throw new Invalid("Write the addendum first");
      if (text.length > NOTE_ADDENDUM_LIMIT) throw new Invalid(`Keep the addendum to ${NOTE_ADDENDUM_LIMIT} characters`);
      await tx.insert(noteAddenda).values({ noteId: id, body: text, createdBy: c.var.userId! });
      await tx.insert(auditEvents).values(audit(c, "create", "individual_note", id, d.client.id, { addendum: true }));
      return addendaOf(tx, id);
    });
    return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  return r;
}
