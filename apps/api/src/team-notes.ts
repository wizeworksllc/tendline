// VISIT-20 (D-93): individual notes for everyone who works with a person or a
// place, whoever wrote them. Only signed notes: a draft is its writer's.
//
// Two ways in. A note about an individual the reader works with is inside
// their client scope, so row-level security decides (0031). A person the office
// assigned to a facility also reads the notes about everyone there now. Those
// are read outside their client scope, once the assignment is known to be
// current, and nothing else is: no visit record, address, plan or
// authorization. Someone they do not work with keeps their initials (D-91).
import { Hono, type Context } from "hono";
import { and, desc, eq, inArray, isNotNull, isNull, lt, ne, sql, type SQL } from "drizzle-orm";
import { auditEvents, authorizations, clients, facilities, noteTemplates, placeAssignments, individualNotes, staff, vendorServices, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { LAST_NOTE_WORDS, TEAM_NOTES_PAGE, type LastNote, type TeamNote, type TeamNoteRow, type TeamNotes } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { readsWholeNote } from "./individual-notes.ts";
import { local, minutesApart, split, viewerToday } from "./time.ts";

const NOT_FOUND = "No individual notes of yours with that ID";
const NOT_YOUR_ROLE = "Your role does not read whole individual notes";

/** The visit has a signed note. Plain SQL, so the column keeps its table's name in a count too. */
export const SIGNED = sql`exists (select 1 from app.individual_notes n where n.visit_id = visits.id and n.submitted_at is not null)`;

/** The facilities the office has this person assigned to now. */
async function assignedFacilities(tx: Tx, me: string): Promise<string[]> {
  const rows = await tx
    .select({ id: facilities.id })
    .from(placeAssignments)
    .innerJoin(facilities, eq(facilities.id, placeAssignments.facilityId))
    .where(and(eq(placeAssignments.staffId, me), isNull(placeAssignments.endedOn), eq(facilities.active, true)));
  return rows.map((r) => r.id);
}

/** The newest signed version of a visit's note. */
async function signedNote(tx: Tx, visitId: string) {
  const [note] = await tx
    .select({ version: individualNotes.version, answers: individualNotes.answers, fields: noteTemplates.fields, signed: local(sql`${individualNotes.submittedAt}`) })
    .from(individualNotes)
    .innerJoin(noteTemplates, eq(noteTemplates.id, individualNotes.templateId))
    .where(and(eq(individualNotes.visitId, visitId), sql`${individualNotes.submittedAt} is not null`))
    .orderBy(desc(individualNotes.version))
    .limit(1);
  return note!;
}

/**
 * The start of each visit's newest signed note, by visit. The template says which
 * answers are written out; the longest one is what happened. No entry when nothing is.
 */
export async function signedWords(tx: Tx, visitIds: string[]): Promise<Map<string, string>> {
  if (!visitIds.length) return new Map();
  const notes = await tx
    .selectDistinctOn([individualNotes.visitId], { visitId: individualNotes.visitId, answers: individualNotes.answers, fields: noteTemplates.fields })
    .from(individualNotes)
    .innerJoin(noteTemplates, eq(noteTemplates.id, individualNotes.templateId))
    .where(and(inArray(individualNotes.visitId, visitIds), isNotNull(individualNotes.submittedAt)))
    .orderBy(individualNotes.visitId, desc(individualNotes.version));
  return new Map(
    notes.flatMap(({ visitId, answers, fields }) => {
      const written = fields.filter((f) => f.kind === "long_text").map((f) => answers[f.key]).filter((a) => typeof a === "string").map((a) => a.trim());
      const words = written.sort((a, b) => b.length - a.length)[0];
      return words && visitId ? [[visitId, words.length > LAST_NOTE_WORDS ? `${words.slice(0, LAST_NOTE_WORDS).trimEnd()}…` : words] as const] : [];
    }),
  );
}

/** How many signed notes there are about a person; with `by`, only those that person wrote. */
export async function signedCount(tx: Tx, clientId: string, by?: string): Promise<number> {
  const [n] = await tx.select({ n: sql<number>`count(*)::int` }).from(visits).where(and(SIGNED, aboutClient(clientId, by)));
  return n!.n;
}
const aboutClient = (clientId: string, by?: string) => and(eq(visits.clientId, clientId), by ? eq(visits.staffId, by) : undefined)!;

/** Visits with the people who are at these facilities now. */
const thereNow = (ids: string[]): SQL => and(inArray(clients.facilityId, ids), ne(clients.status, "discharged"))!;

function rowsQuery(tx: Tx, where: SQL | undefined) {
  return tx
    .select({
      visitId: visits.id,
      client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName },
      initials: sql<string>`left(${clients.firstName}, 1) || '.' || left(${clients.lastName}, 1) || '.'`,
      staff: { id: staff.id, name: staff.name },
      service: vendorServices.name,
      start: local(visits.scheduledStart),
      status: visits.status,
    })
    .from(visits)
    .innerJoin(clients, eq(clients.id, visits.clientId))
    .innerJoin(staff, eq(staff.id, visits.staffId))
    .innerJoin(authorizations, eq(authorizations.id, visits.authorizationId))
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(and(SIGNED, where))
    .orderBy(desc(visits.scheduledStart), desc(visits.id));
}
type Row = Awaited<ReturnType<typeof rowsQuery>>[number];

const out = ({ start, client, ...r }: Row, mine: ReadonlySet<string>): TeamNoteRow => ({ ...r, client: mine.has(client.id) ? client : null, start: split(start)! });

async function pageOf(tx: Tx, where: SQL, asked: number): Promise<{ rows: Row[]; total: number; page: number }> {
  const [n] = await tx.select({ n: sql<number>`count(*)::int` }).from(visits).innerJoin(clients, eq(clients.id, visits.clientId)).where(and(SIGNED, where));
  const total = n!.n;
  const page = Math.min(asked, Math.max(1, Math.ceil(total / TEAM_NOTES_PAGE)));
  return { rows: await rowsQuery(tx, where).limit(TEAM_NOTES_PAGE).offset((page - 1) * TEAM_NOTES_PAGE), total, page };
}

/** VISIT-21, VISIT-23: the newest signed note about a person; with `before`, from before that visit. Read inside the reader's client scope. */
export async function lastNoteAbout(tx: Tx, clientId: string, before?: typeof visits.$inferSelect): Promise<LastNote | null> {
  const [row] = await rowsQuery(tx, and(aboutClient(clientId), before && and(ne(visits.id, before.id), lt(visits.scheduledStart, before.scheduledStart)))).limit(1);
  if (!row) return null;
  const [stay] = await tx.select({ minutes: minutesApart(visits.checkInAt, visits.checkOutAt) }).from(visits).where(eq(visits.id, row.visitId));
  return {
    visitId: row.visitId,
    start: split(row.start)!,
    status: row.status,
    staff: row.staff.name,
    minutes: stay!.minutes,
    words: (await signedWords(tx, [row.visitId])).get(row.visitId) ?? null,
    total: await signedCount(tx, clientId),
  };
}

export function teamNoteRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  /** Past the person's client scope on purpose. Call it only with the facilities they are assigned to. */
  const atPlace = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, zone: zoneOf(c) }, fn);
  const todayOf = async (tx: Tx) => (await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`))[0]!.d;
  const asked = (c: Context<Env>) => Math.max(1, Number.parseInt(c.req.query("page") ?? "1", 10) || 1);
  /** Which of these people the reader sees by name anyway. */
  const seen = async (tx: Tx, ids: string[]) =>
    new Set(ids.length ? (await tx.select({ id: clients.id }).from(clients).where(inArray(clients.id, ids))).map((x) => x.id) : []);

  r.get("/me/clients/:id/notes", async (c) => {
    const id = c.req.param("id");
    if (!c.var.userId || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (!readsWholeNote(c.var.roles)) return fail(c, 403, "FORBIDDEN", NOT_YOUR_ROLE);
    const body = await inTenant(c, async (tx): Promise<TeamNotes | null> => {
      const mine = await seen(tx, [id]);
      if (!mine.size) return null;
      const by = c.req.query("who") === "mine" ? c.var.userId! : undefined;
      const { rows, total, page } = await pageOf(tx, aboutClient(id, by), asked(c));
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, id, { list: "team_notes", count: rows.length }));
      return { items: rows.map((x) => out(x, mine)), total, page, today: await todayOf(tx) };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  r.get("/me/places/partners/:id/notes", async (c) => {
    const me = c.var.userId;
    const id = c.req.param("id");
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (!readsWholeNote(c.var.roles)) return fail(c, 403, "FORBIDDEN", NOT_YOUR_ROLE);
    if (!(await inTenant(c, (tx) => assignedFacilities(tx, me))).includes(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const { rows, total, page } = await atPlace(c, (tx) => pageOf(tx, thereNow([id]), asked(c)));
    const body = await inTenant(c, async (tx): Promise<TeamNotes> => {
      const mine = await seen(tx, [...new Set(rows.map((x) => x.client.id))]);
      await tx.insert(auditEvents).values(audit(c, "view", "facility", id, null, { list: "team_notes", count: rows.length }));
      return { items: rows.map((x) => out(x, mine)), total, page, today: await todayOf(tx) };
    });
    return c.json(body);
  });

  r.get("/me/team-notes/:id", async (c) => {
    const me = c.var.userId;
    const id = c.req.param("id");
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (!readsWholeNote(c.var.roles)) return fail(c, 403, "FORBIDDEN", NOT_YOUR_ROLE);
    const read = async (tx: Tx, where: SQL | undefined) => {
      const [row] = await rowsQuery(tx, and(eq(visits.id, id), where)).limit(1);
      return row ? { row, note: await signedNote(tx, id) } : null;
    };
    const own = await inTenant(c, async (tx) => ({ found: await read(tx, undefined), places: await assignedFacilities(tx, me) }));
    const found = own.found ?? (own.places.length ? await atPlace(c, (tx) => read(tx, thereNow(own.places))) : null);
    if (!found) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const { row, note } = found;
    const body = await inTenant(c, async (tx): Promise<TeamNote> => {
      const mine = await seen(tx, [row.client.id]);
      await tx.insert(auditEvents).values(audit(c, "view", "visit", id, row.client.id, { note: note.version, via: own.found ? "client" : "facility" }));
      return { ...out(row, mine), today: await todayOf(tx), fields: note.fields, answers: note.answers, signedAt: split(note.signed)! };
    });
    return c.json(body);
  });

  return r;
}
