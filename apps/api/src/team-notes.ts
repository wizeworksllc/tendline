// VISIT-20 (D-93): clinical notes for everyone who works with a person or a
// place, whoever wrote them. Only submitted notes: a draft is its writer's. A
// note may have no visit (D-128), so each is found by its own ID.
//
// Two ways in. A note about an individual the reader works with is inside
// their client scope, so row-level security decides (0184). A person the office
// assigned to a facility also reads the notes about everyone there now. Those
// are read outside their client scope, once the assignment is known to be
// current, and nothing else is: no visit record, address, plan or
// authorization. Someone they do not work with keeps their initials (D-91).
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { auditEvents, authorizations, clients, facilities, individualNotes, noteTemplates, placeAssignments, regionalCenters, staff, vendorServices, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { type OfficeNoteRow, type OfficeNotes, LAST_NOTE_WORDS, listPage, listSize, listSort, MY_NOTE_FILTERS, MY_NOTE_SORT_START, MY_NOTE_SORTS, NOTE_SCOPES, TEAM_NOTE_SORT_START, TEAM_NOTE_SORTS, TEAM_NOTES_PAGE, type NoteScope, type TeamNoteSort, type MyNoteSearch, type MyNoteSort, type LastNote, type MyNoteRow, type MyNotes, type NoteAnswers, type NoteField, type NoteOptions, type TeamNote, type TeamNoteRow, type TeamNotes } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { addendaOf, currentTemplates, readsWholeNote, startableTemplates, writesNote } from "./individual-notes.ts";
import { parseListSearch, parseSearchWords } from "./parse.ts";
import { local, minutesApart, split, viewerToday } from "./time.ts";

const NOT_FOUND = "No clinical notes of yours with that ID";
/** The most visits Add note offers. */
const OPEN_VISITS = 100;
const NOT_YOUR_ROLE = "Your role does not read whole clinical notes";

/**
 * A submitted note, at its newest submitted version. A visit's note written before D-128 can have older versions,
 * one for each change after a send-back; those stay as they were and are not listed.
 */
const NEWEST = sql`(${individualNotes.submittedAt} is not null and not exists (
  select 1 from app.individual_notes newer
   where newer.visit_id = ${individualNotes.visitId} and newer.version > ${individualNotes.version} and newer.submitted_at is not null))`;

/** When a note is listed: its visit's start, or when it was submitted for one with no visit. */
const WHEN = sql`coalesce(${visits.scheduledStart}, ${individualNotes.submittedAt}, ${individualNotes.createdAt})`;

/** The facilities the office has this person assigned to now. */
async function assignedFacilities(tx: Tx, me: string): Promise<string[]> {
  const rows = await tx
    .select({ id: facilities.id })
    .from(placeAssignments)
    .innerJoin(facilities, eq(facilities.id, placeAssignments.facilityId))
    .where(and(eq(placeAssignments.staffId, me), isNull(placeAssignments.endedOn), eq(facilities.active, true)));
  return rows.map((r) => r.id);
}

/** The start of a note's longest written answer. The template says which answers are written out. */
export function wordsOf(fields: NoteField[], answers: NoteAnswers): string | null {
  const written = fields.filter((f) => f.kind === "long_text").map((f) => answers[f.key]).filter((a) => typeof a === "string").map((a) => a.trim());
  const words = written.sort((a, b) => b.length - a.length)[0];
  if (!words) return null;
  return words.length > LAST_NOTE_WORDS ? `${words.slice(0, LAST_NOTE_WORDS).trimEnd()}…` : words;
}

/** Each visit's submitted note, by visit: its ID and the start of what happened. No entry for a visit with none. */
export async function submittedNotes(tx: Tx, visitIds: string[]): Promise<Map<string, { noteId: string; words: string | null }>> {
  if (!visitIds.length) return new Map();
  const notes = await tx
    .select({ id: individualNotes.id, visitId: individualNotes.visitId, answers: individualNotes.answers, fields: noteTemplates.fields })
    .from(individualNotes)
    .innerJoin(noteTemplates, eq(noteTemplates.id, individualNotes.templateId))
    .where(and(inArray(individualNotes.visitId, visitIds), NEWEST));
  return new Map(notes.map((n) => [n.visitId!, { noteId: n.id, words: wordsOf(n.fields, n.answers) }] as const));
}

const aboutClient = (clientId: string, by?: string) => and(eq(individualNotes.clientId, clientId), by ? eq(individualNotes.submittedBy, by) : undefined)!;

/** How many submitted notes there are about a person. */
export async function submittedCount(tx: Tx, clientId: string): Promise<number> {
  const [n] = await tx.select({ n: sql<number>`count(*)::int` }).from(individualNotes).where(and(NEWEST, aboutClient(clientId)));
  return n!.n;
}

/** Notes about the people who are at these facilities now. */
const thereNow = (ids: string[]): SQL => and(inArray(clients.facilityId, ids), ne(clients.status, "discharged"))!;

/** D-161: what a record's notes are sorted by. Equal ones run newest first. */
const NOTE_ORDER: Record<TeamNoteSort, SQL> = {
  date: WHEN,
  client: sql`lower(${clients.firstName} || ' ' || ${clients.lastName})`,
  service: sql`lower(coalesce(${vendorServices.name}, ${noteTemplates.name}))`,
  writer: sql`lower(${staff.name})`,
};

function rowsQuery(tx: Tx, where: SQL | undefined, sort?: { key: TeamNoteSort; down: boolean }, shown: SQL = NEWEST) {
  return tx
    .select({
      noteId: individualNotes.id,
      visitId: individualNotes.visitId,
      client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName },
      initials: sql<string>`left(${clients.firstName}, 1) || '.' || left(${clients.lastName}, 1) || '.'`,
      staff: { id: staff.id, name: staff.name },
      service: sql<string>`coalesce(${vendorServices.name}, ${noteTemplates.name})`,
      start: local(WHEN),
      status: visits.status,
      submitted: sql<boolean>`(${individualNotes.submittedAt} is not null)`,
      answers: individualNotes.answers,
      fields: noteTemplates.fields,
    })
    .from(individualNotes)
    .innerJoin(clients, eq(clients.id, individualNotes.clientId))
    .innerJoin(staff, eq(staff.id, sql`coalesce(${individualNotes.submittedBy}, ${individualNotes.createdBy})`))
    .innerJoin(noteTemplates, eq(noteTemplates.id, individualNotes.templateId))
    .leftJoin(visits, eq(visits.id, individualNotes.visitId))
    .leftJoin(authorizations, eq(authorizations.id, visits.authorizationId))
    .leftJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(and(shown, where))
    .orderBy(...(sort ? [sort.down ? desc(NOTE_ORDER[sort.key]) : asc(NOTE_ORDER[sort.key])] : []), desc(WHEN), desc(individualNotes.id));
}
type Row = Awaited<ReturnType<typeof rowsQuery>>[number];

/** Someone the reader does not work with has initials only, and no words: a note's words can hold the name. */
const out = (r: Row, mine: ReadonlySet<string>): TeamNoteRow => ({
  noteId: r.noteId,
  visitId: r.visitId,
  client: mine.has(r.client.id) ? r.client : null,
  initials: r.initials,
  staff: r.staff,
  service: r.service,
  start: split(r.start)!,
  status: r.status,
  words: mine.has(r.client.id) ? wordsOf(r.fields, r.answers) : null,
});

/** How a request wants the list: its sort, its page and the words typed. A list that names no size has TEAM_NOTES_PAGE rows. */
interface Asks {
  sort: { key: TeamNoteSort; down: boolean };
  size: number;
  page: number;
  q?: string;
  /** Only the notes the reader wrote. */
  mine: boolean;
}
const asksOf = (get: (key: string) => string | undefined, q?: string): Asks => ({
  sort: listSort(get("sort"), TEAM_NOTE_SORTS, TEAM_NOTE_SORT_START),
  size: get("size") ? listSize(get("size")) : TEAM_NOTES_PAGE,
  page: listPage(get("page")),
  mine: get("who") === "mine",
  ...(q ? { q } : {}),
});

/** Notes that say these words in an answer. Only for a reader of whole notes, over notes they may open. */
const saying = (q: string) => sql`exists (select 1 from jsonb_each_text(${individualNotes.answers}) said where said.value ilike ${`%${q.replace(/[\\%_]/g, "\\$&")}%`})`;

/** The notes that hold these words: who it is about, who wrote it, or the service. named: the reader sees these people's names; anyone else's is not searched. */
function holding(tx: Tx, q: string, named: SQL | undefined): SQL {
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  return or(
    and(named, or(ilike(sql`${clients.firstName} || ' ' || ${clients.lastName}`, like), ilike(clients.uci, like))),
    inArray(individualNotes.submittedBy, tx.select({ id: staff.id }).from(staff).where(ilike(staff.name, like))),
    inArray(individualNotes.templateId, tx.select({ id: noteTemplates.id }).from(noteTemplates).where(ilike(noteTemplates.name, like))),
    inArray(individualNotes.visitId, tx.select({ id: visits.id }).from(visits).innerJoin(authorizations, eq(authorizations.id, visits.authorizationId)).innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId)).where(ilike(vendorServices.name, like))),
  )!;
}

async function pageOf(tx: Tx, scope: SQL, asks: Asks, named?: SQL): Promise<{ rows: Row[]; total: number; page: number }> {
  const where = and(scope, asks.q ? holding(tx, asks.q, named) : undefined);
  const [n] = await tx.select({ n: sql<number>`count(*)::int` }).from(individualNotes).innerJoin(clients, eq(clients.id, individualNotes.clientId)).where(and(NEWEST, where));
  const total = n!.n;
  const page = Math.min(asks.page, Math.max(1, Math.ceil(total / asks.size)));
  return { rows: await rowsQuery(tx, where, asks.sort).limit(asks.size).offset((page - 1) * asks.size), total, page };
}

/** A submitted note's answers, on its own template version. */
async function noteBody(tx: Tx, noteId: string) {
  const [note] = await tx
    .select({ answers: individualNotes.answers, fields: noteTemplates.fields, template: { name: noteTemplates.name, version: noteTemplates.version }, submitted: local(sql`${individualNotes.submittedAt}`) })
    .from(individualNotes)
    .innerJoin(noteTemplates, eq(noteTemplates.id, individualNotes.templateId))
    .where(eq(individualNotes.id, noteId));
  return note!;
}

/** VISIT-21, VISIT-23: the newest submitted note about a person; with `before`, from before that visit. Read inside the reader's client scope. */
export async function lastNoteAbout(tx: Tx, clientId: string, before?: typeof visits.$inferSelect): Promise<LastNote | null> {
  const earlier = before && and(or(isNull(individualNotes.visitId), ne(individualNotes.visitId, before.id)), sql`${WHEN} < ${before.scheduledStart.toISOString()}::timestamptz`);
  const [row] = await rowsQuery(tx, and(aboutClient(clientId), earlier)).limit(1);
  if (!row) return null;
  const [stay] = row.visitId ? await tx.select({ minutes: minutesApart(visits.checkInAt, visits.checkOutAt) }).from(visits).where(eq(visits.id, row.visitId)) : [];
  const body = await noteBody(tx, row.noteId);
  return {
    noteId: row.noteId,
    visitId: row.visitId,
    start: split(row.start)!,
    status: row.status,
    staff: row.staff.name,
    minutes: stay?.minutes ?? null,
    words: wordsOf(body.fields, body.answers),
    total: await submittedCount(tx, clientId),
  };
}

export function teamNoteRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  /** Past the person's client scope on purpose. Call it only with the facilities they are assigned to. */
  const atPlace = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, zone: zoneOf(c) }, fn);
  const todayOf = async (tx: Tx) => (await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`))[0]!.d;
  /** Which of these people the reader sees by name anyway. */
  const seen = async (tx: Tx, ids: string[]) =>
    new Set(ids.length ? (await tx.select({ id: clients.id }).from(clients).where(inArray(clients.id, ids))).map((x) => x.id) : []);

  r.get("/me/clients/:id/notes", (c) => notesOf(c, { of: "client", id: c.req.param("id") }, asksOf((k) => c.req.query(k))));
  r.get("/me/places/partners/:id/notes", (c) => notesOf(c, { of: "facility", id: c.req.param("id") }, asksOf((k) => c.req.query(k))));
  r.get("/me/places/centers/:id/notes", (c) => notesOf(c, { of: "center", id: c.req.param("id") }, asksOf((k) => c.req.query(k))));

  // D-161: the same three lists by words typed. They go in the body, never a URL.
  r.post("/me/team-notes/search", async (c) => {
    const { q, get } = parseListSearch(await c.req.json().catch(() => null));
    const of = NOTE_SCOPES.find((x) => x === get("of"));
    return of ? notesOf(c, { of, id: get("id") ?? "" }, asksOf(get, q)) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  const notesOf = (c: Context<Env>, scope: NoteScope, asks: Asks) => (scope.of === "client" ? aboutOne(c, scope.id, asks) : scope.of === "facility" ? atFacility(c, scope.id, asks) : ofCenter(c, scope.id, asks));

  async function aboutOne(c: Context<Env>, id: string, asks: Asks) {
    if (!c.var.userId || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (!readsWholeNote(c.var.roles)) return fail(c, 403, "FORBIDDEN", NOT_YOUR_ROLE);
    const body = await inTenant(c, async (tx): Promise<TeamNotes | null> => {
      const mine = await seen(tx, [id]);
      if (!mine.size) return null;
      const { rows, total, page } = await pageOf(tx, aboutClient(id, asks.mine ? c.var.userId! : undefined), asks);
      await tx.insert(auditEvents).values(audit(c, "view", "individual_note", null, id, { list: "team_notes", count: rows.length }));
      const templates = (await startableTemplates(tx, c.var.userId!, c.var.roles, id)).map((t) => ({ id: t.id, name: t.name }));
      return { items: rows.map((x) => out(x, mine)), total, page, today: await todayOf(tx), templates };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  }

  // D-169: Clinical notes in the office: the submitted notes inside the reader's own access, and the drafts they wrote.
  r.get("/notes", (c) => officeNotes(c, (k) => c.req.query(k)));
  // The same by words typed. They go in the body, never a URL.
  r.post("/notes/search", async (c) => {
    const { q, get } = parseListSearch(await c.req.json().catch(() => null));
    return officeNotes(c, get, q);
  });

  async function officeNotes(c: Context<Env>, get: (key: string) => string | undefined, q?: string) {
    const me = c.var.userId;
    if (!me) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (!readsWholeNote(c.var.roles)) return fail(c, 403, "FORBIDDEN", NOT_YOUR_ROLE);
    const asks = asksOf(get, q);
    const size = listSize(get("size"));
    const view = MY_NOTE_FILTERS.find((x) => x === get("status")) ?? "all";
    return c.json(
      await inTenant(c, async (tx): Promise<OfficeNotes> => {
        // A draft of a cancelled visit can never be submitted, so it is not one to finish.
        const DRAFT = sql`(${individualNotes.submittedAt} is null and ${individualNotes.createdBy} = ${me} and not exists (select 1 from app.visits v where v.id = ${individualNotes.visitId} and v.status = 'cancelled'))`;
        const shown = view === "drafts" ? DRAFT : view === "submitted" ? NEWEST : or(NEWEST, DRAFT)!;
        const where = and(asks.mine ? eq(individualNotes.createdBy, me) : undefined, asks.q ? or(holding(tx, asks.q, sql`true`), saying(asks.q)) : undefined);
        const [n] = await tx
          .select({ drafts: sql<number>`(count(*) filter (where ${DRAFT}))::int`, submitted: sql<number>`(count(*) filter (where ${NEWEST}))::int` })
          .from(individualNotes)
          .innerJoin(clients, eq(clients.id, individualNotes.clientId))
          .where(where);
        const counts = { all: n!.drafts + n!.submitted, ...n! };
        const total = counts[view];
        const page = Math.min(asks.page, Math.max(1, Math.ceil(total / size)));
        const rows = await rowsQuery(tx, where, asks.sort, shown).limit(size).offset((page - 1) * size);
        const named = new Set(rows.map((r) => r.client.id));
        await tx.insert(auditEvents).values(audit(c, "view", "individual_note", null, null, { list: "notes", count: rows.length }));
        return { items: rows.map((r): OfficeNoteRow => ({ ...out(r, named), state: r.submitted ? "submitted" : "draft" })), counts, total, page, today: await todayOf(tx) };
      }),
    );
  }

  // D-169, VISIT-24: what Add note starts from in the office: whom the reader may write about, on which templates.
  r.get("/me/notes/options", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (!writesNote(c.var.roles)) return fail(c, 403, "FORBIDDEN", "Your role does not write clinical notes");
    return c.json(
      await inTenant(c, async (tx): Promise<NoteOptions> => {
        const team = await tx
          .select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName })
          .from(clients)
          .where(and(ne(clients.status, "discharged"), sql`(${clients.bcbaId} = ${me} or exists (select 1 from app.client_team t where t.client_id = ${clients.id} and t.staff_id = ${me} and (t.ended_on is null or t.ended_on > current_date)))`))
          .orderBy(asc(clients.lastName), asc(clients.firstName));
        const open = team.length
          ? await tx
              .select({ id: visits.id, clientId: visits.clientId, service: vendorServices.name, start: local(visits.scheduledStart) })
              .from(visits)
              .innerJoin(authorizations, eq(authorizations.id, visits.authorizationId))
              .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
              .where(
                and(
                  eq(visits.staffId, me),
                  inArray(visits.clientId, team.map((x) => x.id)),
                  inArray(visits.status, ["in_progress", "submitted", "sent_back", "approved", "billed", "locked"]),
                  isNotNull(vendorServices.kind),
                  sql`not exists (select 1 from app.individual_notes n where n.visit_id = ${visits.id})`,
                ),
              )
              .orderBy(desc(visits.scheduledStart))
              .limit(OPEN_VISITS)
          : [];
        await tx.insert(auditEvents).values(audit(c, "view", "client", null, null, { list: "note_options", count: team.length }));
        return {
          clients: team,
          templates: (await currentTemplates(tx)).map((x) => ({ id: x.id, name: x.name })),
          visits: open.map((v) => ({ ...v, start: split(v.start)! })),
        };
      }),
    );
  });

  // VISIT-24: the reader's own notes. Every draft they can still finish, then their submitted notes a page at a time.
  r.get("/me/notes", async (c) => {
    if (!c.var.userId) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    return c.json(await myNotes(c, c.var.userId, c.req.query(), null));
  });

  // The same by words typed: the individual's name or UCI. They go in the body, never a URL.
  r.post("/me/notes/search", async (c) => {
    if (!c.var.userId) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body: unknown = await c.req.json().catch(() => null);
    const { q } = parseSearchWords(body);
    const said = Object.fromEntries(Object.entries(body as object).filter(([, v]) => typeof v === "string"));
    return c.json(await myNotes(c, c.var.userId, said, q));
  });

  function myNotes(c: Context<Env>, me: string, asks: Partial<Omit<MyNoteSearch, "q">>, q: string | null): Promise<MyNotes> {
    const { key, down } = listSort(asks.sort, MY_NOTE_SORTS, MY_NOTE_SORT_START);
    const size = listSize(asks.size);
    return inTenant(c, async (tx): Promise<MyNotes> => {
      // A draft of a cancelled visit can never be submitted, so it is not one to finish.
      const DRAFT = sql`(${individualNotes.submittedAt} is null and (${visits.status} is null or ${visits.status} <> 'cancelled'))`;
      const like = q ? `%${q}%` : null;
      const words = like ? or(ilike(sql`${clients.firstName} || ' ' || ${clients.lastName}`, like), ilike(clients.uci, like)) : undefined;
      const mine = and(eq(individualNotes.createdBy, me), or(DRAFT, NEWEST), words);
      const view = MY_NOTE_FILTERS.find((x) => x === asks.status) ?? "all";
      const [n] = await tx
        .select({ drafts: sql<number>`(count(*) filter (where ${DRAFT}))::int`, submitted: sql<number>`(count(*) filter (where ${NEWEST}))::int` })
        .from(individualNotes)
        .innerJoin(clients, eq(clients.id, individualNotes.clientId))
        .leftJoin(visits, eq(visits.id, individualNotes.visitId))
        .where(mine);
      const counts = { all: n!.drafts + n!.submitted, drafts: n!.drafts, submitted: n!.submitted };
      const total = counts[view];
      const page = Math.min(listPage(asks.page), Math.max(1, Math.ceil(total / size)));
      const by: Record<MyNoteSort, SQL> = {
        name: sql`lower(${clients.firstName} || ' ' || ${clients.lastName})`,
        date: sql`coalesce(${visits.scheduledStart}, ${individualNotes.createdAt})`,
        service: sql`lower(coalesce(${vendorServices.name}, ${noteTemplates.name}))`,
        state: sql`(${individualNotes.submittedAt} is not null)`,
      };
      const rows = await tx
        .select({
          id: individualNotes.id,
          visitId: individualNotes.visitId,
          client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName },
          service: sql<string>`coalesce(${vendorServices.name}, ${noteTemplates.name})`,
          start: local(sql`coalesce(${visits.scheduledStart}, ${individualNotes.createdAt})`),
          saved: local(individualNotes.updatedAt),
          submitted: local(sql`${individualNotes.submittedAt}`),
          addenda: sql<number>`(select count(*)::int from app.note_addenda a where a.note_id = ${individualNotes.id})`,
        })
        .from(individualNotes)
        .innerJoin(clients, eq(clients.id, individualNotes.clientId))
        .innerJoin(noteTemplates, eq(noteTemplates.id, individualNotes.templateId))
        .leftJoin(visits, eq(visits.id, individualNotes.visitId))
        .leftJoin(authorizations, eq(authorizations.id, visits.authorizationId))
        .leftJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
        .where(and(mine, view === "drafts" ? DRAFT : view === "submitted" ? NEWEST : undefined))
        .orderBy(down ? desc(by[key]) : asc(by[key]), sql`coalesce(${individualNotes.submittedAt}, ${individualNotes.updatedAt}) desc`, desc(individualNotes.id))
        .limit(size)
        .offset((page - 1) * size);
      await tx.insert(auditEvents).values(audit(c, "view", "individual_note", null, null, { list: "my_notes", count: rows.length }));
      const items = rows.map(({ saved, submitted, start, ...r }): MyNoteRow => ({ ...r, start: split(start)!, savedAt: split(saved)!, submittedAt: split(submitted) }));
      return { today: await todayOf(tx), items, counts, total, page };
    });
  }

  /** The notes about one Regional Center's individuals, inside the reader's own access. */
  async function ofCenter(c: Context<Env>, id: string, asks: Asks) {
    if (!c.var.userId || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (!readsWholeNote(c.var.roles)) return fail(c, 403, "FORBIDDEN", NOT_YOUR_ROLE);
    const body = await inTenant(c, async (tx): Promise<TeamNotes | null> => {
      const [known] = await tx.select({ id: regionalCenters.id }).from(regionalCenters).where(eq(regionalCenters.id, id)).limit(1);
      if (!known) return null;
      const { rows, total, page } = await pageOf(tx, eq(clients.regionalCenterId, id), asks, sql`true`);
      await tx.insert(auditEvents).values(audit(c, "view", "regional_center", id, null, { list: "team_notes", count: rows.length }));
      return { items: rows.map((x) => out(x, new Set(rows.map((r) => r.client.id)))), total, page, today: await todayOf(tx), templates: [] };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  }

  async function atFacility(c: Context<Env>, id: string, asks: Asks) {
    const me = c.var.userId;
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (!readsWholeNote(c.var.roles)) return fail(c, 403, "FORBIDDEN", NOT_YOUR_ROLE);
    // VISIT-20 (D-93): someone the office assigned here reads every note about the people here now. Anyone else,
    // the office app's facility page included, reads the notes about the people here that their own access opens.
    const where = await inTenant(c, async (tx) => ({
      assigned: (await assignedFacilities(tx, me)).includes(id),
      known: (await tx.select({ id: facilities.id }).from(facilities).where(eq(facilities.id, id)).limit(1)).length > 0,
      // Only the people whose names this reader sees anyway are found by name.
      named: asks.q ? (await tx.select({ id: clients.id }).from(clients).where(eq(clients.facilityId, id))).map((x) => x.id) : [],
    }));
    if (!where.known) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const list = (tx: Tx) => pageOf(tx, thereNow([id]), asks, inArray(clients.id, where.named));
    const { rows, total, page } = where.assigned ? await atPlace(c, list) : await inTenant(c, list);
    const body = await inTenant(c, async (tx): Promise<TeamNotes> => {
      const mine = await seen(tx, [...new Set(rows.map((x) => x.client.id))]);
      await tx.insert(auditEvents).values(audit(c, "view", "facility", id, null, { list: "team_notes", count: rows.length }));
      return { items: rows.map((x) => out(x, mine)), total, page, today: await todayOf(tx), templates: [] };
    });
    return c.json(body);
  }

  r.get("/me/team-notes/:id", async (c) => {
    const me = c.var.userId;
    const id = c.req.param("id");
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (!readsWholeNote(c.var.roles)) return fail(c, 403, "FORBIDDEN", NOT_YOUR_ROLE);
    const read = async (tx: Tx, where: SQL | undefined) => {
      const [row] = await rowsQuery(tx, and(eq(individualNotes.id, id), where)).limit(1);
      return row ? { row, note: await noteBody(tx, id), addenda: await addendaOf(tx, id) } : null;
    };
    const own = await inTenant(c, async (tx) => ({ found: await read(tx, undefined), places: await assignedFacilities(tx, me) }));
    const found = own.found ?? (own.places.length ? await atPlace(c, (tx) => read(tx, thereNow(own.places))) : null);
    if (!found) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const { row, note, addenda } = found;
    const body = await inTenant(c, async (tx): Promise<TeamNote> => {
      const mine = await seen(tx, [row.client.id]);
      await tx.insert(auditEvents).values(audit(c, "view", "individual_note", id, row.client.id, { via: own.found ? "client" : "facility" }));
      return {
        ...out(row, mine),
        today: await todayOf(tx),
        template: note.template,
        about: mine.size ? await submittedCount(tx, row.client.id) : 0,
        fields: note.fields,
        answers: note.answers,
        submittedAt: split(note.submitted)!,
        addenda,
        mine: row.staff.id === me,
      };
    });
    return c.json(body);
  });

  return r;
}
