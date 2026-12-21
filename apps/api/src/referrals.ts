// Referral intake (REF-03 to REF-07). A referral names a person who is not a
// client yet: it is client data all the same, so every read and change is
// audited and nothing about the person goes to a URL or a log line.
import { randomUUID } from "node:crypto";
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { auditEvents, clientContacts, clients, documents, holidays, referralEvents, referralFiles, referrals, regionalCenters, serviceEligibility, staff, withTenant, type Db, type Tx } from "@tendline/db";
import { referralReference, respondBy } from "@tendline/domain";
import { documentKey, type StorageAdapter } from "@tendline/adapter-storage";
import {
  REFERRAL_CLOCK_HOURS,
  REFERRAL_FINAL,
  REFERRAL_PAGE_SIZE,
  REFERRAL_VIEWS,
  type ClientService,
  type ContactRelationship,
  type GuardianRole,
  type LocalTime,
  type ReferralDetail,
  type ReferralInput,
  type ReferralUrgency,
  type ReferralList,
  type ReferralStatus,
  type ReferralSummary,
  type ReferralView,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { ensureCard, type CardPlaceOf } from "./cards.ts";
import { addDiagnosis } from "./diagnoses.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { acknowledges, Invalid, parseReferral, parseReferralAccept, parseReferralMove } from "./parse.ts";
import { guardAssignment } from "./staff.ts";

/** How the referral form's parent or guardian role reads as a client contact's relationship. */
const GUARDIAN_TO_CONTACT: Record<GuardianRole, ContactRelationship> = {
  parent: "parent",
  conservator: "conservator",
  legal_guardian: "guardian",
  other: "other",
};
import { addDays, agencyAt, agencyLocal, agencyZone, atTime, local, minutesApart, split, stamp, viewerNow, viewerToday } from "./time.ts";

const NOT_FOUND = "No referral with that ID";
/** A referral can be logged up to this many days after it arrived. */
const LATE_LOG_DAYS = 30;

const at = atTime;

const VIEW_STATUSES: Record<ReferralView, ReferralStatus[]> = {
  open: ["new", "contacted"],
  waitlisted: ["waitlisted"],
  accepted: ["accepted"],
  declined: ["declined"],
};

function referralQuery(tx: Tx) {
  return tx
    .select({
      r: referrals,
      center: { id: regionalCenters.id, name: regionalCenters.name, shortName: regionalCenters.shortName },
      received: local(referrals.receivedAt),
      due: local(referrals.respondBy),
      responded: local(referrals.respondedAt),
      minutesLeft: sql<number | null>`case when ${referrals.respondedAt} is null then floor(extract(epoch from ${referrals.respondBy} - now()) / 60)::int end`,
      tookMinutes: minutesApart(referrals.receivedAt, referrals.respondedAt),
      lateMinutes: sql<number | null>`greatest(0, ${minutesApart(referrals.respondBy, referrals.respondedAt)})`,
      lastNote: sql<string | null>`(select e.note from app.referral_events e where e.referral_id = ${referrals.id} and e.note <> '' order by e.at desc limit 1)`,
      // Age today, in the agency's time zone.
      age: sql<number>`date_part('year', age(current_date, ${referrals.dob}))::int`,
    })
    .from(referrals)
    .innerJoin(regionalCenters, eq(regionalCenters.id, referrals.regionalCenterId));
}

type Row = Awaited<ReturnType<typeof referralQuery>>[number];

function summaryOut(x: Row, minAge: Map<ClientService, number>): ReferralSummary {
  const youngest = minAge.get(x.r.service);
  return {
    id: x.r.id,
    receivedAt: split(x.received)!,
    source: x.r.source,
    regionalCenter: x.center,
    firstName: x.r.firstName,
    lastName: x.r.lastName,
    dob: x.r.dob,
    service: x.r.service,
    coordinator: { name: x.r.coordinatorName, email: x.r.coordinatorEmail, phone: x.r.coordinatorPhone },
    status: x.r.status,
    respondBy: split(x.due)!,
    respondedAt: split(x.responded),
    minutesLeft: x.minutesLeft,
    answeredInMinutes: x.tookMinutes,
    answeredLateMinutes: x.lateMinutes,
    reviewAge: youngest !== undefined && x.age < youngest ? youngest : null,
    lastNote: x.lastNote,
  };
}

async function eligibility(tx: Tx): Promise<Map<ClientService, number>> {
  const rows = await tx.select({ service: serviceEligibility.service, minAge: serviceEligibility.minAge }).from(serviceEligibility);
  return new Map(rows.map((r) => [r.service, r.minAge]));
}

async function loadDetail(tx: Tx, id: string): Promise<ReferralDetail | null> {
  const [x] = await referralQuery(tx).where(eq(referrals.id, id));
  if (!x) return null;
  const events = await tx
    .select({ status: referralEvents.status, note: referralEvents.note, at: local(referralEvents.at) })
    .from(referralEvents)
    .where(eq(referralEvents.referralId, id))
    .orderBy(asc(referralEvents.at));
  const [existing] =
    x.r.uci && !x.r.clientId
      ? await tx
          .select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName, services: clients.services })
          .from(clients)
          .where(eq(clients.uci, x.r.uci))
      : [];
  const files = await tx
    .select({ id: referralFiles.id, fileName: referralFiles.fileName, contentType: referralFiles.contentType, sizeBytes: referralFiles.sizeBytes, at: local(referralFiles.uploadedAt) })
    .from(referralFiles)
    .where(eq(referralFiles.referralId, id))
    .orderBy(asc(referralFiles.uploadedAt));
  return {
    ...summaryOut(x, await eligibility(tx)),
    reference: referralReference(x.r.id),
    uci: x.r.uci,
    language: x.r.language,
    city: x.r.city,
    urgency: x.r.urgency,
    reason: x.r.reason,
    diagnosis: x.r.diagnosis,
    behaviors: x.r.behaviors,
    risks: x.r.risks,
    living: x.r.living,
    school: x.r.school,
    guardianName: x.r.guardianName,
    guardianRole: x.r.guardianRole,
    guardianPhone: x.r.guardianPhone,
    interpreter: x.r.interpreter,
    files: files.map((f) => ({ id: f.id, fileName: f.fileName, contentType: f.contentType, sizeBytes: f.sizeBytes, uploadedAt: split(f.at)! })),
    events: events.map((e) => ({ status: e.status, note: e.note, at: split(e.at)! })),
    clientId: x.r.clientId,
    existingClient: existing ?? null,
  };
}

/** Now and today on the reader's clock. */
export async function nowLocal(tx: Tx): Promise<{ now: string; today: string }> {
  const [t] = await tx.execute<{ now: string; today: string }>(sql`select ${viewerNow} as now, ${viewerToday} as today`);
  return t!;
}

/**
 * REF-03, REF-01: write a referral and start its clock (REF-04). The caller has
 * checked the time received; this checks the Regional Center and writes the
 * first status. Returns the new ID and when the reply is due: on the reader's
 * clock, and as a moment with the agency's zone for an email (D-26).
 *
 * The clock counts the agency's working hours, weekends and holidays, so it
 * runs on the agency's calendar: the time received is turned to the agency's
 * clock, the due time worked out there, and stored as a moment.
 */
export async function insertReferral(
  tx: Tx,
  input: ReferralInput & { city?: string | null; urgency?: ReferralUrgency | null },
  createdBy: string | null,
): Promise<{ id: string; respondBy: LocalTime; due: Date; agencyZone: string }> {
  const [center] = await tx.select({ id: regionalCenters.id }).from(regionalCenters).where(and(eq(regionalCenters.id, input.regionalCenterId), eq(regionalCenters.active, true)));
  if (!center) throw new Invalid("Choose a Regional Center");
  const [received] = await tx.execute<{ agency: string }>(sql`select ${agencyLocal(at(input.receivedAt))} as agency`);
  const days = await tx.select({ day: holidays.day }).from(holidays).where(sql`${holidays.day} >= ${received!.agency.slice(0, 10)}::date`);
  const dueAgency = respondBy(received!.agency, new Set(days.map((d) => d.day)), REFERRAL_CLOCK_HOURS);
  const [row] = await tx
    .insert(referrals)
    .values({ ...input, receivedAt: at(input.receivedAt), respondBy: agencyAt(dueAgency), createdBy })
    .returning({ id: referrals.id, due: referrals.respondBy });
  await tx.insert(referralEvents).values({ referralId: row!.id, status: "new", note: "", at: at(input.receivedAt), createdBy });
  const [shown] = await tx.execute<{ due: string; zone: string }>(sql`select ${local(agencyAt(dueAgency))} as due, ${agencyZone} as zone`);
  return { id: row!.id, respondBy: split(shown!.due)!, due: row!.due, agencyZone: shown!.zone };
}

/** The agency's public website address, or null when it has none. */
export type WebsiteOf = (c: Context<Env>) => Promise<string | null>;

export function referralRoutes(db: Db, storage: StorageAdapter, websiteOf: WebsiteOf = async () => null, cardPlace?: CardPlaceOf) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // ?view=open|waitlisted|accepted|declined  ?page=  ?due=late (open only: new referrals past their answer time, DASH-02)
  // Open referrals come soonest-due first; the rest newest first.
  r.get("/referrals", async (c) => {
    const view = REFERRAL_VIEWS.find((v) => v === c.req.query("view")) ?? "open";
    const late = view === "open" && c.req.query("due") === "late";
    const page = Math.max(1, Number.parseInt(c.req.query("page") ?? "1", 10) || 1);
    const website = await websiteOf(c);
    const body = await inTenant(c, async (tx): Promise<ReferralList> => {
      const grouped = await tx.select({ status: referrals.status, n: sql<number>`count(*)::int` }).from(referrals).groupBy(referrals.status);
      const counts = Object.fromEntries(
        REFERRAL_VIEWS.map((v) => [v, grouped.filter((g) => VIEW_STATUSES[v].includes(g.status)).reduce((sum, g) => sum + g.n, 0)]),
      ) as Record<ReferralView, number>;
      // REF-04: new referrals past their answer time. Counted always, for the line under the title.
      const pastDue: SQL = sql`${referrals.status} = 'new' and ${referrals.respondBy} < now()`;
      const where: SQL = late ? pastDue : inArray(referrals.status, VIEW_STATUSES[view]);
      const [{ overdue }] = (await tx.select({ overdue: sql<number>`count(*)::int` }).from(referrals).where(pastDue)) as [{ overdue: number }];
      const total = late ? overdue : counts[view];
      const pages = Math.max(1, Math.ceil(total / REFERRAL_PAGE_SIZE));
      const order =
        view === "open"
          ? [sql`(${referrals.status} = 'new') desc`, asc(referrals.respondBy)]
          : [desc(referrals.receivedAt)];
      const rows = await referralQuery(tx)
        .where(where)
        .orderBy(...order)
        .limit(REFERRAL_PAGE_SIZE)
        .offset((Math.min(page, pages) - 1) * REFERRAL_PAGE_SIZE);
      // This calendar month on the agency's calendar (D-26): how fast referrals were answered.
      const [m] = await tx
        .select({
          answered: sql<number>`count(${referrals.respondedAt})::int`,
          average: sql<number | null>`round(avg(extract(epoch from ${referrals.respondedAt} - ${referrals.receivedAt}) / 60))::int`,
          late: sql<number>`count(*) filter (where coalesce(${referrals.respondedAt}, now()) > ${referrals.respondBy})::int`,
          now: viewerNow,
        })
        .from(referrals)
        .where(sql`${referrals.receivedAt} >= date_trunc('month', now())`);
      const rules = await eligibility(tx);
      await tx.insert(auditEvents).values(audit(c, "view", "referral", null, null, { list: view, count: rows.length }));
      return {
        items: rows.map((x) => summaryOut(x, rules)),
        counts,
        page: Math.min(page, pages),
        pages,
        month: { answered: m!.answered, averageMinutes: m!.average, late: m!.late },
        now: split(m!.now)!,
        formUrl: website ? `${website}/referral` : null,
        late: late ? total : null,
        overdue,
      };
    });
    return c.json(body);
  });

  r.get("/referrals/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx) => {
      const d = await loadDetail(tx, id);
      if (d) await tx.insert(auditEvents).values(audit(c, "view", "referral", id, d.clientId));
      return d;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // REF-03: a referral that came by email or phone. The clock runs from when it arrived (REF-04).
  r.post("/referrals", async (c) => {
    const input = parseReferral(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const t = await nowLocal(tx);
      if (stamp(input.receivedAt) > t.now) throw new Invalid("The time received cannot be in the future");
      if (input.receivedAt.day < addDays(t.today, -LATE_LOG_DAYS)) throw new Invalid(`A referral can be logged up to ${LATE_LOG_DAYS} days after it arrived`);
      const { id } = await insertReferral(tx, input, c.var.userId);
      await tx.insert(auditEvents).values(audit(c, "create", "referral", id, null, { source: input.source, service: input.service }));
      return loadDetail(tx, id);
    });
    return c.json(body, 201);
  });

  // REF-01: open a file sent with a referral. Sent from here, never from a storage link, and audited.
  r.get("/referral-files/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "No file with that ID");
    const row = await inTenant(c, async (tx) => {
      const [f] = await tx.select().from(referralFiles).where(eq(referralFiles.id, id));
      if (!f) return null;
      await tx.insert(auditEvents).values(audit(c, "view", "referral", f.referralId, null, { file: true }));
      return f;
    });
    if (!row) return fail(c, 404, "NOT_FOUND", "No file with that ID");
    const file = await storage.get(row.blobKey);
    if (!file) return fail(c, 404, "NOT_FOUND", "The file is missing from storage");
    const download = c.req.query("download") === "1";
    return new Response(file.bytes as Uint8Array<ArrayBuffer>, {
      headers: {
        "Content-Type": row.contentType,
        "Content-Length": String(file.bytes.byteLength),
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(row.fileName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });

  // REF-05: contacted, waitlisted or declined. The first response stops the clock.
  // Contacting again adds to the history without changing the status.
  r.post("/referrals/:id/status", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseReferralMove(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const [ref] = await tx.select().from(referrals).where(eq(referrals.id, id));
      if (!ref) return null;
      if (REFERRAL_FINAL.includes(ref.status)) throw new Invalid(`This referral is ${ref.status} and does not change`);
      if (input.status === "waitlisted" && ref.status === "waitlisted") throw new Invalid("This referral is already waitlisted");
      await tx
        .update(referrals)
        .set({ status: input.status, ...(ref.respondedAt ? {} : { respondedAt: sql`now()` }) })
        .where(eq(referrals.id, id));
      await tx.insert(referralEvents).values({ referralId: id, status: input.status, note: input.note, createdBy: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "update", "referral", id, null, { status: input.status }));
      return loadDetail(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // REF-06: accepting makes the client from the referral, so nothing is typed twice.
  // A referral for someone already on file (the same UCI) adds the service to their record.
  r.post("/referrals/:id/accept", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const raw = await c.req.json().catch(() => null);
    const input = parseReferralAccept(raw);
    const prefix = cardPlace ? (await cardPlace(c)).prefix : null;
    const body = await inTenant(c, async (tx) => {
      const [ref] = await tx.select().from(referrals).where(eq(referrals.id, id));
      if (!ref) return null;
      if (REFERRAL_FINAL.includes(ref.status)) throw new Invalid(`This referral is ${ref.status} and does not change`);
      if (input.bcbaId) {
        const [bcba] = await tx.select({ roles: staff.roles }).from(staff).where(and(eq(staff.id, input.bcbaId), eq(staff.active, true)));
        if (!bcba?.roles.includes("bcba")) throw new Invalid("Choose an active BCBA");
        await guardAssignment(tx, input.bcbaId, acknowledges(raw));
      }
      const [existing] = ref.uci ? await tx.select().from(clients).where(eq(clients.uci, ref.uci)) : [];
      let clientId: string;
      if (existing) {
        clientId = existing.id;
        await tx
          .update(clients)
          .set({
            services: [...new Set([...existing.services, ...input.services])],
            ...(existing.bcbaId || !input.bcbaId ? {} : { bcbaId: input.bcbaId }),
            ...(existing.status === "discharged" ? { status: "active" as const, dischargedAt: null } : {}),
            updatedAt: sql`now()`,
          })
          .where(eq(clients.id, clientId));
        await tx.insert(auditEvents).values(audit(c, "update", "client", clientId, clientId, { referral: id, services: input.services }));
      } else {
        const [row] = await tx
          .insert(clients)
          .values({
            firstName: ref.firstName,
            lastName: ref.lastName,
            dob: ref.dob,
            uci: ref.uci,
            language: ref.language,
            city: ref.city,
            regionalCenterId: ref.regionalCenterId,
            services: input.services,
            bcbaId: input.bcbaId,
            coordinatorName: ref.coordinatorName,
            coordinatorEmail: ref.coordinatorEmail,
            coordinatorPhone: ref.coordinatorPhone,
            createdBy: c.var.userId,
          })
          .returning({ id: clients.id });
        clientId = row!.id;
        await tx.insert(auditEvents).values(audit(c, "create", "client", clientId, clientId, { referral: id }));
        // REF-06: the parent or guardian the coordinator named becomes the first contact, in the home language.
        if (ref.guardianName) {
          const relationship = GUARDIAN_TO_CONTACT[ref.guardianRole ?? "other"];
          const [contact] = await tx
            .insert(clientContacts)
            .values({
              clientId,
              name: ref.guardianName,
              relationship,
              phone: ref.guardianPhone,
              language: ref.language,
              contactBy: ref.guardianPhone ? ["call"] : [],
              createdBy: c.var.userId,
              updatedBy: c.var.userId,
            })
            .returning({ id: clientContacts.id });
          await tx.insert(auditEvents).values(audit(c, "create", "contact", contact!.id, clientId, { relationship, referral: id }));
        }
      }
      // CLIENT-04: every active client has a visit code, so the first visit can be scanned. A discharged one who comes back gets a new one.
      const card = prefix ? await ensureCard(tx, clientId, prefix, c.var.userId) : null;
      if (card) await tx.insert(auditEvents).values(audit(c, "create", "card", card.id, clientId, { card: card.shortCode, referral: id }));
      // CLIENT-09: what the coordinator wrote as the diagnosis goes on the Profile tab, unless it is there already.
      if (ref.diagnosis?.trim()) {
        const diagnosis = await addDiagnosis(tx, clientId, { name: ref.diagnosis.trim(), code: null, diagnosedOn: null }, c.var.userId);
        if (diagnosis) await tx.insert(auditEvents).values(audit(c, "create", "diagnosis", diagnosis, clientId, { referral: id }));
      }
      // REF-06: the files sent with the referral go on the client's record. Each is copied to the
      // record's own place in storage first, so a row never points at a file that is not there.
      const files = await tx.select().from(referralFiles).where(eq(referralFiles.referralId, id));
      for (const f of files) {
        const stored = await storage.get(f.blobKey);
        if (!stored) throw new Error("A referral file is missing from storage");
        const documentId = randomUUID();
        const blobKey = documentKey(c.var.tenantId, clientId, documentId);
        await storage.put(blobKey, stored.bytes, f.contentType);
        await tx.insert(documents).values({
          id: documentId,
          clientId,
          kind: "referral",
          title: f.fileName,
          fileName: f.fileName,
          contentType: f.contentType,
          sizeBytes: f.sizeBytes,
          sha256: f.sha256,
          blobKey,
          uploadedAt: f.uploadedAt,
          uploadedBy: c.var.userId,
          updatedBy: c.var.userId,
        });
        await tx.insert(auditEvents).values(audit(c, "create", "document", documentId, clientId, { kind: "referral", contentType: f.contentType, sizeBytes: f.sizeBytes, referral: id }));
      }
      await tx
        .update(referrals)
        .set({ status: "accepted", clientId, ...(ref.respondedAt ? {} : { respondedAt: sql`now()` }) })
        .where(eq(referrals.id, id));
      await tx.insert(referralEvents).values({ referralId: id, status: "accepted", note: input.note, createdBy: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "update", "referral", id, clientId, { status: "accepted", linked: Boolean(existing) }));
      return loadDetail(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  return r;
}
