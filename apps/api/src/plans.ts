// Plans (CLIENT-02, CLIENT-03, CLIENT-04): each client's plans in versions,
// built from the agency's templates. A draft is written, sent for signature,
// and becomes final when everyone listed has signed. A final plan is locked
// (database trigger): a change starts a new version. Plans hold client data, so
// every read and change writes an audit event (PLAT-03).
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { agencySettings, auditEvents, clientVisibleTo, settleReportsDue, cards, clientContacts, clients, planChangeRequests, planSigners, planTemplates, plans, regionalCenters, staff, withTenant, type Db, type Tx } from "@tendline/db";
import type { EmailAdapter } from "@tendline/adapter-email";
import { mailLanguage, sendMail, toSign, type MailBrand } from "@tendline/mail";
import { planPdf, type AgencyArt, type PlanPdfBody } from "@tendline/documents";
import { planPdfWords, staffFormat, terms, type Lang } from "@tendline/i18n";
import {
  PLAN_DUE_DAYS,
  PLAN_TYPES,
  PLAN_VIEWS,
  roleCan,
  type PlanContent,
  type PlanDetail,
  type PlanList,
  type PlanRow,
  type PlanSectionKind,
  type PlanSectionValue,
  type PlanSectionTemplate,
  type PlanSigner,
  type SignerRole,
  type PlanStep,
  type PlanSummary,
  type PlanReview,
  type PlanReviewers,
  type PlansToReview,
  type PlansToSign,
  type PlanTemplate,
  type PlanType,
  type PlanView,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { Invalid, parsePlanCreate, parsePlanReviewAnswer, parsePlanReviewAsk, parsePlanSection, parsePlanSend, parsePlanSign, parsePlanSigners } from "./parse.ts";
import { addDays, dayOf, local, split, viewerToday } from "./time.ts";

const day = dayOf;
const NOT_FOUND = "No plan with that ID";
function summaryQuery(tx: Tx) {
  return tx
    .select({
      p: {
        id: plans.id,
        clientId: plans.clientId,
        type: plans.type,
        title: plans.title,
        version: plans.version,
        status: plans.status,
        reviewDue: plans.reviewDue,
      },
      client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName, uci: clients.uci, bcbaId: clients.bcbaId },
      bcbaName: staff.name,
      updated: local(plans.updatedAt),
      sentOn: day(plans.sentAt),
      finalOn: day(plans.finalAt),
      signed: sql<number>`(select count(*)::int from app.plan_signers s where s.plan_id = ${plans.id} and s.signed_on is not null)`,
      total: sql<number>`(select count(*)::int from app.plan_signers s where s.plan_id = ${plans.id})`,
      // CLIENT-02: the newest open change request from a portal signer.
      change: sql<{ from: string; role: SignerRole; askedOn: string } | null>`(select json_build_object('from', s.name, 'role', s.role, 'askedOn', to_char(r.asked_at at time zone app.viewer_zone(), 'YYYY-MM-DD'))
        from app.plan_change_requests r join app.plan_signers s on s.id = r.signer_id
        where r.plan_id = ${plans.id} and r.answered_at is null order by r.asked_at desc limit 1)`,
      // CLIENT-02: a draft out for a supervisor review.
      review: {
        waiting: sql<boolean>`(${plans.status} = 'draft' and ${plans.reviewAskedAt} is not null and ${plans.reviewedAt} is null)`,
        // Send back clears the ask and keeps the note (see the review answer below).
        sentBack: sql<boolean>`(${plans.status} = 'draft' and ${plans.reviewAskedAt} is null and ${plans.reviewNote} is not null)`,
        forMe: sql<boolean>`coalesce(${plans.reviewerId} = app.current_staff_id(), false)`,
        reviewer: sql<string | null>`(select r.name from app.staff r where r.id = ${plans.reviewerId})`,
        from: sql<string | null>`(select a.name from app.staff a where a.id = ${plans.reviewAskedBy})`,
        askedOn: day(plans.reviewAskedAt),
      },
    })
    .from(plans)
    .innerJoin(clients, eq(clients.id, plans.clientId))
    .leftJoin(staff, eq(staff.id, clients.bcbaId));
}
type SummaryRow = Awaited<ReturnType<ReturnType<typeof summaryQuery>["where"]>>[number];

function summaryOut(r: SummaryRow): PlanSummary {
  const { bcbaId, ...client } = r.client;
  return {
    id: r.p.id,
    type: r.p.type,
    title: r.p.title,
    version: r.p.version,
    status: r.p.status,
    client,
    bcba: bcbaId && r.bcbaName ? { id: bcbaId, name: r.bcbaName } : null,
    signatures: { signed: r.signed, total: r.total },
    updatedAt: split(r.updated)!,
    sentOn: r.sentOn,
    finalOn: r.finalOn,
    reviewDue: r.p.reviewDue,
    reviewWaiting:
      r.review.waiting && r.review.reviewer && r.review.askedOn
        ? { forMe: r.review.forMe, reviewer: r.review.reviewer, from: r.review.from, askedOn: r.review.askedOn }
        : null,
    sentBack: r.review.sentBack && r.review.reviewer ? { reviewer: r.review.reviewer } : null,
    changeRequest: r.change ?? null,
  };
}

/** Every version of a client's plans: plan types in the agency's order, newest version first in each. */
export async function clientPlans(tx: Tx, clientId: string): Promise<PlanSummary[]> {
  const rows = await summaryQuery(tx).where(eq(plans.clientId, clientId));
  return rows
    .map(summaryOut)
    .sort((a, b) => PLAN_TYPES.indexOf(a.type) - PLAN_TYPES.indexOf(b.type) || b.version - a.version);
}

/** Of every version, the one that is current for each plan: a version being written or signed, else the final one. */
export function currentPlans(all: PlanSummary[]): PlanSummary[] {
  return PLAN_TYPES.flatMap((t) => {
    const mine = all.filter((p) => p.type === t);
    return mine.filter((p) => p.status === "draft" || p.status === "signing").concat(mine.filter((p) => p.status === "final")).slice(0, 1);
  });
}

const isEmpty = (v: PlanContent[string] | undefined) => v === undefined || (Array.isArray(v) ? v.length === 0 : v.trim() === "");

/** The agency's today (D-26): a review due date is on the agency's calendar. */
async function today(tx: Tx): Promise<string> {
  const [t] = await tx.execute<{ d: string }>(sql`select current_date::text as d`);
  return t!.d;
}


/** A contact who can sign in to the portal now: invited, signed up, not archived. Use with client_contacts joined. */
export const portalOpen = sql<boolean>`coalesce(${clientContacts.userId} is not null and ${clientContacts.portalInvitedAt} is not null and ${clientContacts.archivedAt} is null, false)`;

/**
 * Makes a plan final when nobody is left to sign: the previous final version of
 * its type is superseded and the review date is set. Staff and the portal both
 * end here. Returns true when the plan became final.
 */
export async function finalizeIfSigned(
  tx: Tx,
  p: { id: string; clientId: string; type: PlanType; templateId: string; version: number },
  auditRow: (detail: Record<string, unknown>) => typeof auditEvents.$inferInsert,
): Promise<boolean> {
  const [left] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(planSigners)
    .where(and(eq(planSigners.planId, p.id), isNull(planSigners.signedOn)));
  if (left!.n > 0) return false;
  const [template] = await tx.select({ reviewMonths: planTemplates.reviewMonths }).from(planTemplates).where(eq(planTemplates.id, p.templateId));
  await tx
    .update(plans)
    .set({ status: "superseded" })
    .where(and(eq(plans.clientId, p.clientId), eq(plans.type, p.type), eq(plans.status, "final")));
  await tx
    .update(plans)
    .set({
      status: "final",
      finalAt: sql`now()`,
      reviewDue: template?.reviewMonths ? sql`(current_date + make_interval(months => ${template.reviewMonths}))::date` : null,
      updatedAt: sql`now()`,
    })
    .where(eq(plans.id, p.id));
  await tx.insert(auditEvents).values(auditRow({ status: "final", version: p.version }));
  // RPT-02: a final plan meets the client's report of its kind. A portal session sees no due reports; the worker settles those.
  const [portal] = await tx.execute<{ on: boolean }>(sql`select app.is_portal() as on`);
  if (!portal!.on) await settleReportsDue(tx, p.clientId);
  return true;
}

/** One plan version with everything the plan page shows, or null. */
export async function loadDetail(tx: Tx, id: string): Promise<PlanDetail | null> {
  const [row] = await summaryQuery(tx).where(eq(plans.id, id));
  if (!row) return null;
  const [full] = await tx
    .select({ sections: plans.sections, content: plans.content, supersedesId: plans.supersedesId, templateId: plans.templateId, signBy: plans.signBy, center: regionalCenters.name, centerShort: regionalCenters.shortName })
    .from(plans)
    .innerJoin(clients, eq(clients.id, plans.clientId))
    .innerJoin(regionalCenters, eq(regionalCenters.id, clients.regionalCenterId))
    .where(eq(plans.id, id));
  const signers = await tx
    .select({ s: planSigners, portal: portalOpen })
    .from(planSigners)
    .leftJoin(clientContacts, eq(clientContacts.id, planSigners.contactId))
    .where(eq(planSigners.planId, id))
    .orderBy(asc(planSigners.position));
  const [previous] = full!.supersedesId
    ? await tx.select({ id: plans.id, version: plans.version, status: plans.status, content: plans.content }).from(plans).where(eq(plans.id, full!.supersedesId))
    : [];
  const versions = await tx
    .select({
      id: plans.id,
      version: plans.version,
      status: plans.status,
      createdOn: day(plans.createdAt),
      finalOn: day(plans.finalAt),
      signers: sql<number>`(select count(*)::int from app.plan_signers s where s.plan_id = app.plans.id and s.signed_on is not null)`,
    })
    .from(plans)
    .where(and(eq(plans.clientId, row.p.clientId), eq(plans.type, row.p.type)))
    .orderBy(desc(plans.version));
  // A plan with a section marked onCard prints on the client's H.E.L.P. card (CLIENT-04).
  const [card] = (full!.sections as PlanSectionTemplate[]).some((s) => s.onCard)
    ? await tx
        .select({ shortCode: cards.shortCode })
        .from(cards)
        .where(and(eq(cards.clientId, row.p.clientId), eq(cards.kind, "qr_card"), isNull(cards.deactivatedAt)))
        .limit(1)
    : [];
  const [template] = await tx.select({ signerRoles: planTemplates.signerRoles }).from(planTemplates).where(eq(planTemplates.id, full!.templateId));
  const review = await reviewOf(tx, id);
  const changes = await tx
    .select({
      id: planChangeRequests.id,
      from: planSigners.name,
      role: planSigners.role,
      note: planChangeRequests.note,
      askedOn: dayOf(planChangeRequests.askedAt),
      answeredOn: dayOf(planChangeRequests.answeredAt),
      answeredBy: sql<string | null>`(select a.name from app.staff a where a.id = ${planChangeRequests.answeredBy})`,
    })
    .from(planChangeRequests)
    .innerJoin(planSigners, eq(planSigners.id, planChangeRequests.signerId))
    .where(eq(planChangeRequests.planId, id))
    .orderBy(desc(sql`${planChangeRequests.answeredAt} is null`), desc(planChangeRequests.askedAt));
  const latest = versions[0]!;
  return {
    ...summaryOut(row),
    regionalCenter: full!.centerShort ?? full!.center,
    sections: full!.sections,
    content: full!.content,
    signers: signers.map(
      ({ s, portal }): PlanSigner => ({ id: s.id, role: s.role, name: s.name, staffId: s.staffId, contactId: s.contactId, portal, signedOn: s.signedOn, method: s.method, typed: s.method === "portal" && s.signedOn !== null && s.signature === null }),
    ),
    previous: previous ?? null,
    versions: versions.map((v) => ({ ...v, createdOn: v.createdOn!, finalOn: v.finalOn })),
    latestId: latest.id === id ? null : latest.id,
    card: card ?? null,
    suggestedSigners: template?.signerRoles ?? [],
    review,
    changeRequests: changes.map((r) => ({ ...r, askedOn: r.askedOn! })),
    signBy: full!.signBy,
  };
}

/** CLIENT-02: the draft's supervisor review, with the reviewer's and the writer's names. */
async function reviewOf(tx: Tx, id: string): Promise<PlanReview | null> {
  const [r] = await tx
    .select({
      reviewerId: plans.reviewerId,
      askedBy: plans.reviewAskedBy,
      askedOn: day(plans.reviewAskedAt),
      reviewedOn: day(plans.reviewedAt),
      note: plans.reviewNote,
      reviewer: sql<string | null>`(select s.name from app.staff s where s.id = ${plans.reviewerId})`,
      asker: sql<string | null>`(select s.name from app.staff s where s.id = ${plans.reviewAskedBy})`,
    })
    .from(plans)
    .where(eq(plans.id, id));
  if (!r?.reviewerId || !r.reviewer) return null;
  return {
    state: r.reviewedOn ? "reviewed" : r.askedOn ? "waiting" : "returned",
    reviewer: { id: r.reviewerId, name: r.reviewer },
    askedBy: r.askedBy && r.asker ? { id: r.askedBy, name: r.asker } : null,
    askedOn: r.askedOn,
    reviewedOn: r.reviewedOn,
    note: r.note,
  };
}

/** A section's words as the PDF lays them out; null when nothing is written yet. */
function pdfBody(kind: PlanSectionKind, v: PlanSectionValue | undefined): PlanPdfBody {
  if (isEmpty(v)) return null;
  switch (kind) {
    case "text":
      return { text: v as string };
    case "list":
      return { items: v as string[] };
    case "steps":
      return { steps: v as PlanStep[] };
    case "rows":
      return { rows: v as PlanRow[] };
  }
}

/**
 * CLIENT-02: one plan version as a PDF. The fixed words, the plan's name and the
 * section headings in the reader's language (D-40, when the template has them);
 * the plan's own words as written.
 */
export function planPdfOf(d: PlanDetail, more: { agency: string; art: AgencyArt; titleEs: string | null; today: string }, lang: Lang) {
  return planPdfFrom(
    {
      ...d,
      titleEs: more.titleEs,
      client: `${d.client.firstName} ${d.client.lastName}`,
      createdOn: d.versions.find((v) => v.id === d.id)!.createdOn,
    },
    more,
    lang,
  );
}

/** What a plan PDF is made from: a staff plan, or a version the family portal can see (PORTAL-02). */
export interface PlanPdfSource {
  type: PlanType;
  title: string;
  titleEs: string | null;
  version: number;
  status: PlanDetail["status"];
  client: string;
  regionalCenter: string | null;
  createdOn: string;
  sentOn: string | null;
  finalOn: string | null;
  reviewDue: string | null;
  sections: PlanSectionTemplate[];
  content: PlanContent;
  signers: Array<Pick<PlanSigner, "name" | "role" | "signedOn" | "method">>;
}

export function planPdfFrom(d: PlanPdfSource, more: { agency: string; art: AgencyArt; today: string }, lang: Lang) {
  const w = planPdfWords(lang);
  const words = terms(lang);
  const f = staffFormat(lang);
  const dates: Array<[string, string]> = [[w.started, f.date(d.createdOn)]];
  // A plan taken back to draft keeps its old sent day; it is not out for signature.
  if (d.sentOn && d.status !== "draft") dates.push([w.sent, f.date(d.sentOn)]);
  if (d.finalOn) dates.push([w.final, f.date(d.finalOn)]);
  if (d.reviewDue) dates.push([w.reviewDue, f.date(d.reviewDue)]);
  return planPdf({
    agency: more.agency,
    art: more.art,
    title: lang === "es" && d.titleEs ? d.titleEs : d.title,
    kind: words.planType[d.type],
    version: d.version,
    status: words.planStatus[d.status],
    draft: d.status === "draft",
    client: d.client,
    regionalCenter: d.regionalCenter,
    dates,
    sections: d.sections.map((s) => ({ title: (lang === "es" && s.es?.title) || s.title, body: pdfBody(s.kind, d.content[s.key]) })),
    signers: d.signers.map((s) => ({
      name: s.name,
      role: words.signerRole[s.role],
      signed: s.signedOn ? (s.method ? w.signed(words.signMethod[s.method], f.date(s.signedOn)) : f.date(s.signedOn)) : null,
    })),
    printedOn: f.date(more.today),
    words: w,
  });
}

export interface PlanOptions {
  email: EmailAdapter;
  /** The agency's portal address, or null when it has none; and the name its email comes from. */
  portal: (c: Context<Env>) => Promise<{ link: string | null; agency: string; brand: MailBrand }>;
  /** WEB-08: the agency's logo, icon and wordmark for the PDF. */
  art: (c: Context, tx: Tx) => Promise<AgencyArt>;
}

export function planRoutes(db: Db, opts: PlanOptions) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  /**
   * Emails each portal signer that something waits in the portal (PLAT-10). The
   * email names no client and no document (no PHI in email): only the agency,
   * the staff member who sent it, and the link.
   */
  async function tellPortalSigners(c: Context<Env>, people: Array<{ email: string | null; language: string }>, from: string | null) {
    const to = people.filter((x): x is { email: string; language: string } => Boolean(x.email));
    if (!to.length) return;
    const { link, brand } = await opts.portal(c);
    if (!link) return;
    for (const person of to) {
      // The plan is sent either way; staff see the portal status on the plan.
      await sendMail(opts.email, toSign, { link, from }, { to: person.email, brand, language: mailLanguage(person.language) });
    }
  }

  /** The plan, in this agency, or a 404. */
  async function planOr404(tx: Tx, id: string) {
    if (!UUID.test(id)) return null;
    const [p] = await tx.select().from(plans).where(eq(plans.id, id));
    return p ?? null;
  }

  r.get("/plan-templates", async (c) => {
    const rows = await inTenant(c, (tx) => tx.select().from(planTemplates).orderBy(asc(planTemplates.type)));
    const items: PlanTemplate[] = rows
      .sort((a, b) => PLAN_TYPES.indexOf(a.type) - PLAN_TYPES.indexOf(b.type))
      .map((t) => ({ type: t.type, name: t.name, sections: t.sections, signerRoles: t.signerRoles, reviewMonths: t.reviewMonths }));
    return c.json({ items });
  });

  // ?view=action|due|drafts|all  ?type=<plan type>  ?bcba=<staff id>. The current version of each plan.
  r.get("/plans", async (c) => {
    const view = PLAN_VIEWS.find((v) => v === c.req.query("view")) ?? "action";
    const type = PLAN_TYPES.find((t) => t === c.req.query("type")) ?? null;
    // CLIENT-02: "me" is the reader's own caseload as BCBA, as on the clients list.
    const bcba = c.req.query("bcba") === "me" ? c.var.userId : c.req.query("bcba");
    const body = await inTenant(c, async (tx): Promise<PlanList> => {
      const now = await today(tx);
      const rows = await summaryQuery(tx).where(
        and(ne(plans.status, "superseded"), bcba && UUID.test(bcba) ? eq(clients.bcbaId, bcba) : undefined),
      );
      const open = new Set(rows.filter((x) => x.p.status === "draft" || x.p.status === "signing").map((x) => `${x.p.clientId}:${x.p.type}`));
      // A final plan with a newer version being written shows as that newer version.
      const current = rows.filter((x) => x.p.status !== "final" || !open.has(`${x.p.clientId}:${x.p.type}`));
      const soon = addDays(now, PLAN_DUE_DAYS);
      const inView = (x: SummaryRow, v: PlanView) => {
        switch (v) {
          case "action":
            return x.p.status === "draft" || x.p.status === "signing";
          case "due":
            return x.p.status === "final" && x.p.reviewDue !== null && x.p.reviewDue <= soon;
          case "drafts":
            return x.p.status === "draft";
          case "all":
            return true;
        }
      };
      const byType = Object.fromEntries(PLAN_TYPES.map((t) => [t, current.filter((x) => x.p.type === t).length])) as Record<PlanType, number>;
      const typed = type ? current.filter((x) => x.p.type === type) : current;
      const counts = Object.fromEntries(PLAN_VIEWS.map((v) => [v, typed.filter((x) => inView(x, v)).length])) as Record<PlanView, number>;
      const items = typed.filter((x) => inView(x, view)).map(summaryOut);
      const name = (p: PlanSummary) => `${p.client.lastName} ${p.client.firstName} ${PLAN_TYPES.indexOf(p.type)}`;
      if (view === "due") items.sort((a, b) => (a.reviewDue ?? "").localeCompare(b.reviewDue ?? ""));
      else if (view === "all") items.sort((a, b) => name(a).localeCompare(name(b)));
      else items.sort((a, b) => `${b.updatedAt.day}T${b.updatedAt.time}`.localeCompare(`${a.updatedAt.day}T${a.updatedAt.time}`));
      await tx.insert(auditEvents).values(audit(c, "view", "plan", null, null, { list: view, count: items.length }));
      return { items, counts, byType, today: now };
    });
    return c.json(body);
  });

  // CLIENT-02: plans out for signature where the signed-in person is a signer who has not signed yet, oldest sent first.
  // For "Plan waiting for your signature" on Today.
  r.get("/plans/to-sign", async (c) => {
    const me = c.var.userId;
    const body = await inTenant(c, async (tx): Promise<PlansToSign> => {
      if (!me) return { items: [] };
      const rows = await summaryQuery(tx)
        .where(
          and(
            eq(plans.status, "signing"),
            sql`exists (select 1 from app.plan_signers s where s.plan_id = ${plans.id} and s.staff_id = ${me} and s.signed_on is null)`,
          ),
        )
        .orderBy(asc(plans.sentAt));
      const items = rows.map(summaryOut);
      await tx.insert(auditEvents).values(audit(c, "view", "plan", null, null, { list: "to-sign", count: items.length }));
      return { items };
    });
    return c.json(body);
  });

  // CLIENT-02: drafts waiting for the signed-in person's review, oldest asked first. For Today.
  r.get("/plans/to-review", async (c) => {
    const me = c.var.userId;
    const body = await inTenant(c, async (tx): Promise<PlansToReview> => {
      if (!me) return { items: [] };
      const rows = await summaryQuery(tx)
        .where(and(eq(plans.status, "draft"), eq(plans.reviewerId, me), isNotNull(plans.reviewAskedAt), isNull(plans.reviewedAt)))
        .orderBy(asc(plans.reviewAskedAt));
      const items = rows.map(summaryOut);
      await tx.insert(auditEvents).values(audit(c, "view", "plan", null, null, { list: "to-review", count: items.length }));
      return { items };
    });
    return c.json(body);
  });

  r.get("/plans/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const detail = await inTenant(c, async (tx) => {
      const d = await loadDetail(tx, id);
      if (d) await tx.insert(auditEvents).values(audit(c, "view", "plan", id, d.client.id));
      return d;
    });
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // CLIENT-02: one version as a PDF, in the reader's language (?lang=es). Read like the plan itself
  // (same roles, same client scope) and audited as an export (PLAT-03). The file name holds the
  // version and the day, never the client. ?download=1 saves it instead of showing it.
  r.get("/plans/:id/pdf", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const lang: Lang = c.req.query("lang") === "es" ? "es" : "en";
    const made = await inTenant(c, async (tx) => {
      const d = await loadDetail(tx, id);
      if (!d) return null;
      const [row] = await tx.select({ titleEs: plans.titleEs, today: viewerToday }).from(plans).where(eq(plans.id, id));
      const [s] = await tx.select({ legalName: agencySettings.legalName }).from(agencySettings);
      await tx.insert(auditEvents).values(audit(c, "export", "plan", id, d.client.id, { format: "pdf", version: d.version }));
      const agency = s?.legalName ?? (await opts.portal(c)).agency;
      return { version: d.version, today: row!.today, bytes: await planPdfOf(d, { agency, art: await opts.art(c, tx), titleEs: row!.titleEs, today: row!.today }, lang) };
    });
    if (!made) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const as = c.req.query("download") === "1" ? "attachment" : "inline";
    return c.body(made.bytes as Uint8Array<ArrayBuffer>, 200, {
      "content-type": "application/pdf",
      "content-disposition": `${as}; filename="plan-v${made.version}-${made.today}.pdf"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    });
  });

  // CLIENT-02: start a client's first plan of a type, from the agency's template.
  r.post("/plans", async (c) => {
    const input = parsePlanCreate(await c.req.json().catch(() => null));
    const id = await inTenant(c, async (tx) => {
      const [client] = await tx.select({ status: clients.status, bcbaId: clients.bcbaId, bcbaName: staff.name }).from(clients).leftJoin(staff, eq(staff.id, clients.bcbaId)).where(eq(clients.id, input.clientId));
      if (!client) throw new Invalid("Choose the individual");
      if (client.status === "discharged") throw new Invalid("This individual is discharged. Make them active again before starting a plan");
      const [template] = await tx.select().from(planTemplates).where(eq(planTemplates.type, input.type));
      if (!template) throw new Invalid("This agency has no template for that kind of plan");
      const existing = await tx
        .select({ status: plans.status })
        .from(plans)
        .where(and(eq(plans.clientId, input.clientId), eq(plans.type, input.type), ne(plans.status, "superseded")));
      if (existing.some((x) => x.status === "draft" || x.status === "signing")) {
        throw new Invalid(`This individual already has a ${template.name} being written. Open it from the plans list`);
      }
      if (existing.some((x) => x.status === "final")) {
        throw new Invalid(`This individual already has a final ${template.name}. Open it and start a review to make a new version`);
      }
      const [plan] = await tx
        .insert(plans)
        .values({
          clientId: input.clientId,
          templateId: template.id,
          type: input.type,
          title: template.name,
          titleEs: template.nameEs,
          version: 1,
          sections: template.sections,
          createdBy: c.var.userId,
          updatedBy: c.var.userId,
        })
        .returning({ id: plans.id });
      // The client's BCBA signs first. Others are named on the plan, from the template's roles.
      if (template.signerRoles.includes("bcba") && client.bcbaId && client.bcbaName) {
        await tx.insert(planSigners).values({ planId: plan!.id, position: 1, role: "bcba", name: client.bcbaName, staffId: client.bcbaId });
      }
      await tx.insert(auditEvents).values(audit(c, "create", "plan", plan!.id, input.clientId, { type: input.type, version: 1 }));
      return plan!.id;
    });
    return c.json(await inTenant(c, (tx) => loadDetail(tx, id)), 201);
  });

  // A final plan's review: a new draft version, copied from it, on the current template.
  r.post("/plans/:id/revise", async (c) => {
    const id = c.req.param("id");
    const newId = await inTenant(c, async (tx) => {
      const p = await planOr404(tx, id);
      if (!p) return null;
      if (p.status !== "final") throw new Invalid("Only the final version can be reviewed. Open the newest version");
      const [open] = await tx
        .select({ id: plans.id })
        .from(plans)
        .where(and(eq(plans.clientId, p.clientId), eq(plans.type, p.type), inArray(plans.status, ["draft", "signing"])));
      if (open) throw new Invalid("A new version of this plan is already being written");
      const [template] = await tx.select().from(planTemplates).where(eq(planTemplates.type, p.type));
      const sections: PlanSectionTemplate[] = template?.sections ?? p.sections;
      const content = Object.fromEntries(Object.entries(p.content).filter(([k]) => sections.some((s) => s.key === k)));
      const [next] = await tx
        .insert(plans)
        .values({
          clientId: p.clientId,
          templateId: template?.id ?? p.templateId,
          type: p.type,
          title: template?.name ?? p.title,
          titleEs: template ? template.nameEs : p.titleEs,
          version: p.version + 1,
          sections,
          content,
          supersedesId: p.id,
          createdBy: c.var.userId,
          updatedBy: c.var.userId,
        })
        .returning({ id: plans.id });
      const signers = await tx.select().from(planSigners).where(eq(planSigners.planId, p.id)).orderBy(asc(planSigners.position));
      if (signers.length) {
        await tx
          .insert(planSigners)
          .values(signers.map((s) => ({ planId: next!.id, position: s.position, role: s.role, name: s.name, staffId: s.staffId, contactId: s.contactId })));
      }
      await tx.insert(auditEvents).values(audit(c, "create", "plan", next!.id, p.clientId, { type: p.type, version: p.version + 1, from: p.version }));
      return next!.id;
    });
    if (!newId) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    return c.json(await inTenant(c, (tx) => loadDetail(tx, newId)), 201);
  });

  // One section's words. Drafts only.
  r.patch("/plans/:id", async (c) => {
    const id = c.req.param("id");
    const raw = await c.req.json().catch(() => null);
    const detail = await inTenant(c, async (tx) => {
      const p = await planOr404(tx, id);
      if (!p) return null;
      if (p.status !== "draft") throw new Invalid("Only a draft can be changed. Take it back to draft, or start a new version");
      const { key, value } = parsePlanSection(raw, p.sections);
      await tx
        .update(plans)
        // CLIENT-02: a change after the review passed puts the draft back in the reviewer's list.
        .set({ content: { ...p.content, [key]: value }, reviewedAt: null, updatedAt: sql`now()`, updatedBy: c.var.userId })
        .where(eq(plans.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "plan", id, p.clientId, { section: key }));
      return loadDetail(tx, id);
    });
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // Who signs, in order. Drafts only.
  r.put("/plans/:id/signers", async (c) => {
    const id = c.req.param("id");
    const list = parsePlanSigners(await c.req.json().catch(() => null));
    const detail = await inTenant(c, async (tx) => {
      const p = await planOr404(tx, id);
      if (!p) return null;
      if (p.status !== "draft") throw new Invalid("Signers change only while the plan is a draft");
      const staffIds = list.map((s) => s.staffId).filter((x): x is string => x !== null);
      if (staffIds.length) {
        const found = await tx.select({ id: staff.id }).from(staff).where(inArray(staff.id, staffIds));
        if (found.length !== new Set(staffIds).size) throw new Invalid("Choose a staff member who works here");
      }
      const contactIds = list.map((s) => s.contactId).filter((x): x is string => x !== null);
      if (new Set(contactIds).size !== contactIds.length) throw new Invalid("A contact can sign a plan only once");
      if (contactIds.length) {
        const found = await tx
          .select({ id: clientContacts.id })
          .from(clientContacts)
          .where(and(inArray(clientContacts.id, contactIds), eq(clientContacts.clientId, p.clientId), isNull(clientContacts.archivedAt)));
        if (found.length !== contactIds.length) throw new Invalid("Choose one of this individual's contacts");
      }
      await tx.delete(planSigners).where(eq(planSigners.planId, id));
      await tx.insert(planSigners).values(list.map((s, i) => ({ planId: id, position: i + 1, ...s })));
      await tx.update(plans).set({ updatedAt: sql`now()`, updatedBy: c.var.userId }).where(eq(plans.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "plan", id, p.clientId, { signers: list.length }));
      return loadDetail(tx, id);
    });
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // CLIENT-02: who may review this draft: active, writes plans, may already see the client, and not the reader.
  // The reader's own supervisor is marked and listed first.
  r.get("/plans/:id/reviewers", async (c) => {
    const id = c.req.param("id");
    const body = await inTenant(c, async (tx): Promise<PlanReviewers | null> => {
      const p = await planOr404(tx, id);
      if (!p) return null;
      const me = c.var.userId;
      const [mine] = me ? await tx.select({ supervisorId: staff.supervisorId }).from(staff).where(eq(staff.id, me)) : [];
      const people = await tx.select({ id: staff.id, name: staff.name, title: staff.title, roles: staff.roles }).from(staff).where(eq(staff.active, true)).orderBy(asc(staff.name));
      const items: PlanReviewers["items"] = [];
      for (const s of people) {
        if (s.id === me || !roleCan(s.roles, "plans", "write")) continue;
        if (!(await clientVisibleTo(tx, s.id, s.roles, p.clientId))) continue;
        items.push({ id: s.id, name: s.name, title: s.title, supervisor: s.id === mine?.supervisorId });
      }
      items.sort((a, b) => Number(b.supervisor) - Number(a.supervisor));
      return { items };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // CLIENT-02: ask a co-worker who writes plans to review the draft. Optional: sending for signatures never waits for it.
  r.post("/plans/:id/review", async (c) => {
    const id = c.req.param("id");
    const { reviewerId } = parsePlanReviewAsk(await c.req.json().catch(() => null));
    const detail = await inTenant(c, async (tx) => {
      const p = await planOr404(tx, id);
      if (!p) return null;
      if (p.status !== "draft") throw new Invalid("Only a draft can be reviewed");
      if (reviewerId === c.var.userId) throw new Invalid("Choose someone else to review your draft");
      const [who] = await tx.select({ roles: staff.roles, active: staff.active }).from(staff).where(eq(staff.id, reviewerId));
      if (!who?.active || !roleCan(who.roles, "plans", "write")) throw new Invalid("Choose someone who writes plans");
      // PLAT-01: a review never widens who sees a client.
      if (!(await clientVisibleTo(tx, reviewerId, who.roles, p.clientId))) throw new Invalid("Choose someone who can see this individual's record");
      await tx
        .update(plans)
        .set({ reviewerId, reviewAskedBy: c.var.userId, reviewAskedAt: sql`now()`, reviewedAt: null, reviewNote: null, updatedAt: sql`now()`, updatedBy: c.var.userId })
        .where(eq(plans.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "plan", id, p.clientId, { review: "asked" }));
      return loadDetail(tx, id);
    });
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // CLIENT-02: the reviewer passes the draft, or sends it back with what to change. Only the person asked.
  r.post("/plans/:id/review/answer", async (c) => {
    const id = c.req.param("id");
    const answer = parsePlanReviewAnswer(await c.req.json().catch(() => null));
    const detail = await inTenant(c, async (tx) => {
      const p = await planOr404(tx, id);
      if (!p) return null;
      if (p.status !== "draft" || !p.reviewerId || !p.reviewAskedAt) throw new Invalid("Nobody asked for a review of this draft");
      if (p.reviewerId !== c.var.userId) throw new Invalid("Only the person asked can review this draft");
      await tx
        .update(plans)
        .set(
          answer.reviewed
            ? { reviewedAt: sql`now()`, reviewNote: answer.note, updatedAt: sql`now()`, updatedBy: c.var.userId }
            : { reviewAskedAt: null, reviewedAt: null, reviewNote: answer.note, updatedAt: sql`now()`, updatedBy: c.var.userId },
        )
        .where(eq(plans.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "plan", id, p.clientId, { review: answer.reviewed ? "reviewed" : "returned" }));
      return loadDetail(tx, id);
    });
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // CLIENT-02, PORTAL-03: staff called the family back or sent a new version: the change request is answered.
  r.post("/plans/:id/change-requests/:requestId/answer", async (c) => {
    const { id, requestId } = c.req.param();
    const detail = await inTenant(c, async (tx) => {
      const p = await planOr404(tx, id);
      if (!p || !UUID.test(requestId)) return null;
      const [done] = await tx
        .update(planChangeRequests)
        .set({ answeredAt: sql`now()`, answeredBy: c.var.userId })
        .where(and(eq(planChangeRequests.id, requestId), eq(planChangeRequests.planId, id), isNull(planChangeRequests.answeredAt)))
        .returning({ id: planChangeRequests.id });
      if (!done) throw new Invalid("This request is already answered");
      await tx.insert(auditEvents).values(audit(c, "update", "plan", id, p.clientId, { changeRequest: "answered" }));
      return loadDetail(tx, id);
    });
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // CLIENT-02: take the review request off the draft.
  r.delete("/plans/:id/review", async (c) => {
    const id = c.req.param("id");
    const detail = await inTenant(c, async (tx) => {
      const p = await planOr404(tx, id);
      if (!p) return null;
      if (p.status !== "draft") throw new Invalid("Only a draft's review can be taken off");
      await tx
        .update(plans)
        .set({ reviewerId: null, reviewAskedBy: null, reviewAskedAt: null, reviewedAt: null, reviewNote: null, updatedAt: sql`now()`, updatedBy: c.var.userId })
        .where(eq(plans.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "plan", id, p.clientId, { review: "removed" }));
      return loadDetail(tx, id);
    });
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // Draft to waiting for signatures. Every required section must have words.
  r.post("/plans/:id/send", async (c) => {
    const id = c.req.param("id");
    const { signBy } = parsePlanSend(await c.req.json().catch(() => null));
    const detail = await inTenant(c, async (tx) => {
      const p = await planOr404(tx, id);
      if (!p) return null;
      if (p.status !== "draft") throw new Invalid("Only a draft can be sent for signature");
      const missing = p.sections.filter((s) => s.required && isEmpty(p.content[s.key])).map((s) => s.title);
      if (missing.length) throw new Invalid(`Fill in ${missing.join(", ")} before sending`);
      const [signer] = await tx.select({ id: planSigners.id }).from(planSigners).where(eq(planSigners.planId, id)).limit(1);
      if (!signer) throw new Invalid("Add at least one person to sign before sending");
      if (signBy) {
        // The agency's today, so a day picked late in the evening is not refused.
        const [t] = await tx.execute<{ d: string }>(sql`select greatest(current_date, app.viewer_today())::text as d`);
        if (signBy < t!.d) throw new Invalid("Sign by must be today or later");
      }
      await tx.update(plans).set({ status: "signing", sentAt: sql`now()`, signBy, updatedAt: sql`now()`, updatedBy: c.var.userId }).where(eq(plans.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "plan", id, p.clientId, { status: "signing", ...(signBy ? { signBy } : {}) }));
      const tell = await tx
        .select({ email: clientContacts.email, language: clientContacts.language })
        .from(planSigners)
        .innerJoin(clientContacts, eq(clientContacts.id, planSigners.contactId))
        .where(and(eq(planSigners.planId, id), portalOpen));
      const [me] = c.var.userId ? await tx.select({ name: staff.name }).from(staff).where(eq(staff.id, c.var.userId)) : [];
      return { detail: await loadDetail(tx, id), tell, from: me?.name ?? null };
    });
    if (!detail) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    await tellPortalSigners(c, detail.tell, detail.from);
    return c.json(detail.detail);
  });

  // Back to draft, to change the words. Signatures already recorded are taken off.
  r.post("/plans/:id/draft", async (c) => {
    const id = c.req.param("id");
    const detail = await inTenant(c, async (tx) => {
      const p = await planOr404(tx, id);
      if (!p) return null;
      if (p.status !== "signing") throw new Invalid("Only a plan waiting for signatures can go back to draft");
      await tx
        .update(planSigners)
        .set({ signedOn: null, method: null, recordedAt: null, recordedBy: null, signedName: null, signature: null, signedAt: null })
        .where(eq(planSigners.planId, id));
      await tx.update(plans).set({ status: "draft", signBy: null, updatedAt: sql`now()`, updatedBy: c.var.userId }).where(eq(plans.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "plan", id, p.clientId, { status: "draft" }));
      return loadDetail(tx, id);
    });
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // Record one signature. The last one makes the plan final and replaces the previous final version.
  r.post("/plans/:id/signers/:signerId/sign", async (c) => {
    const id = c.req.param("id");
    const signerId = c.req.param("signerId");
    const input = parsePlanSign(await c.req.json().catch(() => null));
    const detail = await inTenant(c, async (tx) => {
      const p = await planOr404(tx, id);
      if (!p || !UUID.test(signerId)) return null;
      const [s] = await tx.select().from(planSigners).where(and(eq(planSigners.id, signerId), eq(planSigners.planId, id)));
      if (!s) return null;
      if (p.status !== "signing") throw new Invalid("Signatures are recorded only while the plan waits for them");
      if (s.signedOn) throw new Invalid(`${s.name} has already signed`);
      if (input.method === "in_app" && !s.staffId) throw new Invalid("Only a staff member signs in the app. Record a paper signature for others");
      // CLIENT-02: without signatures write, a staff member records only their own signature, in the app.
      if (!roleCan(c.var.roles, "signatures", "write") && (s.staffId !== c.var.userId || input.method !== "in_app")) return "forbidden" as const;
      // A date the reader typed: not past the latest today, theirs or the agency's, and not before the day it was sent on their clock (D-26).
      const [w] = await tx.execute<{ now: string; sent: string }>(
        sql`select greatest(current_date, app.viewer_today())::text as now, ${dayOf(sql`${p.sentAt!.toISOString()}::timestamptz`)} as sent`,
      );
      const { now, sent } = w!;
      if (input.signedOn > now) throw new Invalid("The date signed cannot be in the future");
      if (input.signedOn < addDays(sent, -1)) throw new Invalid("The date signed cannot be before the plan was sent");
      await tx
        .update(planSigners)
        .set({ signedOn: input.signedOn, method: input.method, recordedAt: sql`now()`, recordedBy: c.var.userId })
        .where(eq(planSigners.id, signerId));
      await tx.insert(auditEvents).values(audit(c, "sign", "plan", id, p.clientId, { signer: s.role, method: input.method }));

      await finalizeIfSigned(tx, p, (detail) => audit(c, "update", "plan", id, p.clientId, detail));
      return loadDetail(tx, id);
    });
    if (detail === "forbidden") return fail(c, 403, "FORBIDDEN", "Only your own signature can be recorded here");
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  return r;
}
