// Questions to the office (CONTENT-10). Any staff member asks; Owner and
// Operations answer, and the asker gets a notice. An answer can become a
// library guide: a draft article holding the question and the answer, never
// the asker's name. A notice says only that a question came or was answered.
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, isNotNull, isNull, ne, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { auditEvents, notifications, officeQuestions, staff, stillWorking, withTenant, type Db, type Tx } from "@tendline/db";
import {
  CONTENT_LIMITS,
  CONTENT_STAFF_AUDIENCES,
  QUESTION_MAX,
  QUESTION_SORTS,
  QUESTION_VIEWS,
  listPage,
  listSize,
  listSort,
  questionSortStart,
  type OfficeQuestion,
  type QuestionList,
  type QuestionView,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { insertDraft } from "./content.ts";
import { fail, UUID, zoneOf, type Env } from "./http.ts";
import { asBody, requiredText } from "./parse.ts";
import { local, split } from "./time.ts";

const NOT_FOUND = "No question with that ID";

/** CONTENT-10: Owner and Operations answer (the same roles as app.answers_questions() in SQL). */
export const answersQuestions = (roles: readonly string[]) => roles.includes("owner") || roles.includes("operations");

const askers = alias(staff, "asker");
const answerers = alias(staff, "answerer");

const VIEW: Record<QuestionView, (me: string | null) => SQL | undefined> = {
  mine: (me) => (me ? eq(officeQuestions.askedBy, me) : sql`false`),
  open: () => isNull(officeQuestions.answeredAt),
  answered: () => isNotNull(officeQuestions.answeredAt),
  all: () => undefined,
};

function questionsQuery(tx: Tx) {
  return tx
    .select({
      q: officeQuestions,
      asked: local(officeQuestions.askedAt),
      answered: local(officeQuestions.answeredAt),
      asker: { id: askers.id, name: askers.name },
      answerer: answerers.name,
    })
    .from(officeQuestions)
    .innerJoin(askers, eq(askers.id, officeQuestions.askedBy))
    .leftJoin(answerers, eq(answerers.id, officeQuestions.answeredBy));
}

type Row = Awaited<ReturnType<typeof questionsQuery>>[number];

function questionOut(r: Row, office: boolean): OfficeQuestion {
  const answered = r.q.answeredAt !== null;
  return {
    id: r.q.id,
    question: r.q.question,
    askedAt: split(r.asked)!,
    askedBy: r.asker,
    answer: r.q.answer,
    answeredAt: split(r.answered),
    answeredBy: r.answerer ?? null,
    guideId: r.q.guideItemId,
    can: { answer: office, guide: office && answered && r.q.guideItemId === null },
  };
}

/** A guide's title is the question; a longer question is cut at a word and given whole in the text. */
export function guideTitle(question: string): string {
  const one = question.replace(/\s+/g, " ").trim();
  if (one.length <= CONTENT_LIMITS.title) return one;
  const cut = one.slice(0, CONTENT_LIMITS.title - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 40 ? cut.lastIndexOf(" ") : cut.length)}…`;
}

export function questionRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const one = async (tx: Tx, c: Context<Env>, id: string) => {
    const [row] = await questionsQuery(tx).where(eq(officeQuestions.id, id));
    return row ? questionOut(row, answersQuestions(c.var.roles)) : null;
  };

  // ?view=mine|open|answered|all  ?sort= ?size= ?page=. With no page, one list of up to 200. All but mine are the office's; anyone else sees only their own.
  r.get("/questions", async (c) => {
    const office = answersQuestions(c.var.roles);
    const me = c.var.userId ?? null;
    const asked = QUESTION_VIEWS.find((v) => v === c.req.query("view"));
    const view: QuestionView = office ? (asked ?? "open") : "mine";
    if (asked && asked !== "mine" && !office) return fail(c, 403, "FORBIDDEN", "Only an Owner or Operations sees every question");
    const body = await inTenant(c, async (tx): Promise<QuestionList> => {
      const [n] = await tx
        .select({
          mine: sql<number>`(count(*) filter (where ${VIEW.mine(me)}))::int`,
          open: sql<number>`(count(*) filter (where ${office}::boolean and ${VIEW.open(me)}))::int`,
          answered: sql<number>`(count(*) filter (where ${office}::boolean and ${VIEW.answered(me)}))::int`,
          all: sql<number>`(count(*) filter (where ${office}::boolean))::int`,
        })
        .from(officeQuestions);
      const size = c.req.query("page") ? listSize(c.req.query("size")) : 200;
      const page = Math.min(listPage(c.req.query("page")), Math.max(1, Math.ceil(n![view] / size)));
      const sort = listSort(c.req.query("sort"), QUESTION_SORTS, questionSortStart(view));
      const by = { asked: officeQuestions.askedAt, question: sql`lower(${officeQuestions.question})`, who: askers.name, state: sql`${officeQuestions.answeredAt} is not null` }[sort.key];
      const rows = await questionsQuery(tx)
        .where(VIEW[view](me))
        .orderBy(sort.down ? desc(by) : asc(by), desc(officeQuestions.askedAt), asc(officeQuestions.id))
        .limit(size)
        .offset((page - 1) * size);
      return { items: rows.map((x) => questionOut(x, office)), counts: n as Record<QuestionView, number>, page, office };
    });
    return c.json(body);
  });

  r.get("/questions/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const q = await inTenant(c, (tx) => one(tx, c, id));
    return q ? c.json(q) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // Anyone on staff asks. Owner and Operations, other than the asker, get a notice that names no one's words.
  r.post("/questions", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 403, "FORBIDDEN", "Sign in as a staff member to ask the office");
    const question = requiredText(asBody(await c.req.json().catch(() => null)).question, "Question", 1, QUESTION_MAX.question);
    const asked = await inTenant(c, async (tx) => {
      const [row] = await tx.insert(officeQuestions).values({ askedBy: me, question }).returning({ id: officeQuestions.id });
      const office = await tx
        .select({ id: staff.id })
        .from(staff)
        .where(and(stillWorking, ne(staff.id, me), sql`${staff.roles}::text[] && array['owner', 'operations']::text[]`));
      if (office.length) {
        await tx
          .insert(notifications)
          .values(office.map((o) => ({ staffId: o.id, kind: "question_asked" as const, entityId: row!.id, dedupeKey: `question_asked:${row!.id}:${o.id}` })))
          .onConflictDoNothing();
      }
      await tx.insert(auditEvents).values(audit(c, "create", "question", row!.id, null, {}));
      return (await one(tx, c, row!.id))!;
    });
    return c.json(asked, 201);
  });

  // Owner and Operations answer, or change an answer. The asker is told once.
  r.post("/questions/:id/answer", async (c) => {
    if (!answersQuestions(c.var.roles)) return fail(c, 403, "FORBIDDEN", "Only an Owner or Operations answers a question");
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const answer = requiredText(asBody(await c.req.json().catch(() => null)).answer, "Answer", 1, QUESTION_MAX.answer);
    const done = await inTenant(c, async (tx) => {
      const [row] = await tx
        .update(officeQuestions)
        .set({ answer, answeredBy: c.var.userId, answeredAt: sql`coalesce(${officeQuestions.answeredAt}, now())` })
        .where(eq(officeQuestions.id, id))
        .returning({ askedBy: officeQuestions.askedBy });
      if (!row) return null;
      if (row.askedBy !== c.var.userId) {
        await tx
          .insert(notifications)
          .values({ staffId: row.askedBy, kind: "question_answered", entityId: id, dedupeKey: `question_answered:${id}` })
          .onConflictDoNothing();
      }
      await tx.insert(auditEvents).values(audit(c, "update", "question", id, null, { answered: true }));
      return one(tx, c, id);
    });
    return done ? c.json(done) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // An answer becomes a draft library article for every staff role: the question and the answer, no names.
  r.post("/questions/:id/guide", async (c) => {
    if (!answersQuestions(c.var.roles)) return fail(c, 403, "FORBIDDEN", "Only an Owner or Operations makes a guide");
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const made = await inTenant(c, async (tx) => {
      const [q] = await tx.select().from(officeQuestions).where(eq(officeQuestions.id, id));
      if (!q) return null;
      if (!q.answeredAt) return { refused: "Answer the question first" };
      if (q.guideItemId) return { refused: "This answer is a guide already" };
      const title = guideTitle(q.question);
      // A question cut short in the title is given whole above the answer.
      const whole = !title.endsWith("…");
      const text = (t: string) => ({ kind: "text" as const, text: t.slice(0, CONTENT_LIMITS.text) });
      const guide = await insertDraft(
        tx,
        {
          kind: "article",
          audience: [...CONTENT_STAFF_AUDIENCES],
          regions: [],
          pinned: false,
          requireConfirm: false,
          endsOn: null,
          title: { en: title, es: null },
          body: { en: whole ? [text(q.answer)] : [text(q.question), text(q.answer)], es: null },
        },
        c.var.userId,
      );
      await tx.update(officeQuestions).set({ guideItemId: guide }).where(eq(officeQuestions.id, id));
      await tx.insert(auditEvents).values(audit(c, "create", "content", guide, null, { kind: "article", version: 1, fromQuestion: id }));
      return { id: guide };
    });
    if (!made) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if ("refused" in made) return fail(c, 400, "VALIDATION", made.refused);
    return c.json(made, 201);
  });

  return r;
}
