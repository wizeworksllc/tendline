// Referral intake (REF-03 to REF-07). A referral names a person who is not a
// client yet: it is client data all the same, so every read and change is
// audited and nothing about the person goes to a URL or a log line.
import { createHash, randomUUID } from "node:crypto";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { alias } from "drizzle-orm/pg-core";
import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import {
  agencySettings,
  auditEvents,
  clientContacts,
  clients,
  documents,
  holidays,
  referralEvents,
  referralFiles,
  referrals,
  regionalCenters,
  serviceEligibility,
  staff,
  tasks,
  vendorServices,
  withTenant,
  type Db,
  type Tx,
} from "@tendline/db";
import { isDayOff, referralReference, respondBy } from "@tendline/domain";
import { documentKey, referralFileKey, type StorageAdapter } from "@tendline/adapter-storage";
import type { EmailAdapter } from "@tendline/adapter-email";
import { referralAnswer, sendMail, type MailBrand } from "@tendline/mail";
import {
  DOCUMENT_MAX_BYTES,
  REFERRAL_CLOCK_HOURS,
  REFERRAL_FINAL,
  REFERRAL_LIST_QUERY,
  REFERRAL_NEXT_STEPS,
  REFERRAL_SORT_START,
  REFERRAL_SORTS,
  REFERRAL_STATUSES,
  REFERRAL_VIEWS,
  listSize,
  listSort,
  pageRows,
  roleCan,
  sortRows,
  STAFF_ROLES,
  type ClientService,
  type ContactRelationship,
  type DocumentType,
  type GuardianRole,
  type KnownCoordinator,
  type LocalTime,
  type ReferralDetail,
  type ReferralInput,
  type ReferralList,
  type ReferralMatch,
  type ReferralNext,
  type ReferralNextInput,
  type ReferralReason,
  type ReferralStatus,
  type ReferralSummary,
  type ReferralTodo,
  type ReferralUrgency,
  type ReferralView,
  type SamePerson,
  type SamePersonInput,
  type StaffRole,
} from "@tendline/contracts";
import { audit, changedFields } from "./audit.ts";
import { agencyToday } from "./billing.ts";
import { ensureCard, type CardPlaceOf } from "./cards.ts";
import { addDiagnosis } from "./diagnoses.ts";
import { cleanName, sniff } from "./documents.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import {
  acknowledges,
  Invalid,
  PHONE,
  parseReferral,
  parseReferralAccept,
  parseReferralContact,
  parseReferralDecline,
  parseReferralDetails,
  parseReferralWaitlist,
  parseSamePerson,
} from "./parse.ts";
import { guardAssignment } from "./staff.ts";
import { addDays, agencyAt, agencyLocal, agencyZone, atTime as at, dayOf, local, minutesApart, split, stamp, viewerNow, viewerToday } from "./time.ts";

/** How the referral form's parent or guardian role reads as a client contact's relationship. */
const GUARDIAN_TO_CONTACT: Record<GuardianRole, ContactRelationship> = {
  parent: "parent",
  conservator: "conservator",
  legal_guardian: "guardian",
  other: "other",
};

/** A contact must have a number that works (CLIENT-05), and the referral form takes any words. Without one, staff add the contact later. */
const canBeContact = (ref: { guardianName: string | null; guardianPhone: string | null }) => Boolean(ref.guardianName && ref.guardianPhone && PHONE.test(ref.guardianPhone));

const NOT_FOUND = "No referral with that ID";
const FILE_TOO_LARGE = "The file must be 20 MB or smaller";
/** A referral can be logged up to this many days after it arrived. */
const LATE_LOG_DAYS = 30;
/** A next step can be planned up to this many days ahead. */
const PLAN_DAYS = 366;
/** The people who answer referrals. */
const OFFICE = STAFF_ROLES.filter((r) => roleCan([r], "referrals", "write"));

const VIEW_STATUSES: Record<ReferralView, readonly ReferralStatus[]> = {
  open: ["new", "contacted"],
  waitlisted: ["waitlisted"],
  accepted: ["accepted"],
  declined: ["declined"],
  all: REFERRAL_STATUSES,
};

const nextStaff = alias(staff, "next_staff");
const pastDue: SQL = sql`${referrals.status} = 'new' and ${referrals.respondBy} < now()`;
/** D-159: an open referral whose next step is late: the first answer, or the step the office planned. */
const lateStep: SQL = sql`((${pastDue}) or (${referrals.status} = 'contacted' and ${referrals.nextOn} < app.viewer_today()))`;
/** AUTH-01: accepted, and the individual has no authorization at all, so no visit can start. */
const noAuthorization = sql<boolean>`(${referrals.status} = 'accepted'
  and exists (select 1 from app.clients k where k.id = ${referrals.clientId} and k.status = 'active')
  and not exists (select 1 from app.authorizations a where a.client_id = ${referrals.clientId}))`;
/** The last contact with the coordinator or the family. Before D-117 a contact was a status. */
const lastContact = sql`(select max(e.at) from app.referral_events e
  where e.referral_id = ${referrals.id} and (e.kind = 'contact' or (e.kind = 'status' and e.status = 'contacted')))`;
/** The event that gave a referral the status it has now, for its reason and its day. */
const decision = (column: "at" | "reason") => sql`(select e.${sql.raw(column)} from app.referral_events e
  where e.referral_id = ${referrals.id} and e.kind = 'status' and e.status = ${referrals.status} and e.status in ('accepted', 'declined', 'waitlisted')
  order by e.at desc limit 1)`;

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
      lastNote: sql<string | null>`(select e.note from app.referral_events e where e.referral_id = ${referrals.id} and e.note <> ''
        and (${referrals.status} not in ('waitlisted', 'declined') or (e.kind = 'status' and e.status = ${referrals.status}))
        order by e.at desc limit 1)`,
      // Age today, in the agency's time zone.
      age: sql<number>`date_part('year', age(current_date, ${referrals.dob}))::int`,
      nextStaff: { id: nextStaff.id, name: nextStaff.name },
      lastContactOn: dayOf(lastContact),
      why: sql<ReferralReason | null>`${decision("reason")}`,
      decidedOn: dayOf(decision("at")),
      noAuthorization,
    })
    .from(referrals)
    .innerJoin(regionalCenters, eq(regionalCenters.id, referrals.regionalCenterId))
    .leftJoin(nextStaff, eq(nextStaff.id, referrals.nextStaffId));
}

type Row = Awaited<ReturnType<typeof referralQuery>>[number];

const nextOut = (r: Pick<Row["r"], "nextStep" | "nextOn">, who: { id: string; name: string } | null): ReferralNext | null =>
  r.nextStep && r.nextOn ? { step: r.nextStep, on: r.nextOn, staff: who?.id ? { id: who.id, name: who.name } : null } : null;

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
    age: x.age,
    risks: x.r.risks,
    next: nextOut(x.r, x.nextStaff),
    lastContactOn: x.lastContactOn,
    why: x.why,
    decidedOn: x.decidedOn,
    noAuthorization: x.noAuthorization,
  };
}

async function eligibility(tx: Tx): Promise<Map<ClientService, number>> {
  const rows = await tx.select({ service: serviceEligibility.service, minAge: serviceEligibility.minAge }).from(serviceEligibility);
  return new Map(rows.map((r) => [r.service, r.minAge]));
}

const sameName = (p: { firstName: SQL | typeof referrals.firstName | typeof clients.firstName; lastName: SQL | typeof referrals.lastName | typeof clients.lastName; dob: SQL | typeof referrals.dob | typeof clients.dob }, who: SamePersonInput) =>
  sql`(lower(trim(${p.firstName})) = lower(${who.firstName}) and lower(trim(${p.lastName})) = lower(${who.lastName}) and ${p.dob} = ${who.dob}::date)`;

/**
 * REF-06, D-117: someone already on file who is this person. The same UCI is the same person. The same
 * name and birth date may be, unless the two UCIs differ: many referrals come with no UCI.
 */
async function matchOf(tx: Tx, who: SamePersonInput): Promise<ReferralMatch | null> {
  const byUci = sql`coalesce(${clients.uci} = ${who.uci}::text, false)`;
  const byName = sql`(${sameName(clients, who)} and (${clients.uci} is null or ${who.uci}::text is null))`;
  const [row] = await tx
    .select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName, dob: clients.dob, services: clients.services, uci: sql<boolean>`${byUci}` })
    .from(clients)
    .where(sql`${byUci} or ${byName}`)
    .orderBy(sql`${byUci} desc`, sql`(${clients.status} = 'active') desc`)
    .limit(1);
  if (!row) return null;
  const { uci, ...client } = row;
  return { ...client, by: uci ? "uci" : "name" };
}

/** The Regional Center's active services of one kind, with the rate in effect today. */
async function centerServicesOf(tx: Tx, centerId: string, kind: ClientService): Promise<NonNullable<ReferralDetail["centerServices"]>> {
  return tx
    .select({
      name: vendorServices.name,
      unit: vendorServices.unit,
      // vendor_services.id by hand: inside the subquery the column alone would be the rate's.
      rateCents: sql<number | null>`(select r.rate_cents from app.vendor_service_rates r where r.vendor_service_id = vendor_services.id and r.effective_from <= current_date order by r.effective_from desc limit 1)`,
    })
    .from(vendorServices)
    .where(and(eq(vendorServices.regionalCenterId, centerId), eq(vendorServices.kind, kind), eq(vendorServices.active, true)))
    .orderBy(asc(vendorServices.name));
}

const officePeople = (tx: Tx) =>
  tx.select({ id: staff.id, name: staff.name }).from(staff).where(and(eq(staff.active, true), sql`${staff.roles} && ${`{${OFFICE.join(",")}}`}::text[]`)).orderBy(asc(staff.name));

const bcbasOf = (tx: Tx) =>
  tx
    .select({
      id: staff.id,
      name: staff.name,
      languages: staff.languages,
      region: staff.region,
      clients: sql<number>`(select count(*)::int from app.clients k where k.bcba_id = ${staff.id} and k.status = 'active')`,
    })
    .from(staff)
    .where(and(eq(staff.active, true), sql`'bcba' = any(${staff.roles})`))
    .orderBy(asc(staff.name));

/** The next day the agency works: not a weekend, not one of its holidays. */
async function nextWorkday(tx: Tx, today: string): Promise<string> {
  const off = new Set((await tx.select({ day: holidays.day }).from(holidays).where(sql`${holidays.day} > ${today}::date`)).map((h) => h.day));
  let day = addDays(today, 1);
  while (isDayOff(day, off)) day = addDays(day, 1);
  return day;
}

async function loadDetail(tx: Tx, id: string, roles: readonly StaffRole[]): Promise<ReferralDetail | null> {
  const [x] = await referralQuery(tx).where(eq(referrals.id, id));
  if (!x) return null;
  const events = await tx
    .select({ e: referralEvents, at: local(referralEvents.at), by: staff.name })
    .from(referralEvents)
    .leftJoin(staff, eq(staff.id, referralEvents.createdBy))
    .where(eq(referralEvents.referralId, id))
    .orderBy(asc(referralEvents.at));
  const files = await tx
    .select({ id: referralFiles.id, fileName: referralFiles.fileName, contentType: referralFiles.contentType, sizeBytes: referralFiles.sizeBytes, at: local(referralFiles.uploadedAt) })
    .from(referralFiles)
    .where(eq(referralFiles.referralId, id))
    .orderBy(asc(referralFiles.uploadedAt));
  const rules = await eligibility(tx);
  const open = !REFERRAL_FINAL.includes(x.r.status);
  const today = await agencyToday(tx);
  return {
    ...summaryOut(x, rules),
    reference: referralReference(x.r.id),
    uci: x.r.uci,
    language: x.r.language,
    city: x.r.city,
    urgency: x.r.urgency,
    reason: x.r.reason,
    diagnosis: x.r.diagnosis,
    behaviors: x.r.behaviors,
    living: x.r.living,
    school: x.r.school,
    guardianName: x.r.guardianName,
    guardianRole: x.r.guardianRole,
    guardianPhone: x.r.guardianPhone,
    guardianToContact: canBeContact(x.r),
    interpreter: x.r.interpreter,
    files: files.map((f) => ({ id: f.id, fileName: f.fileName, contentType: f.contentType, sizeBytes: f.sizeBytes, uploadedAt: split(f.at)! })),
    events: events.map(({ e, at, by }) => ({ kind: e.kind, status: e.status, note: e.note, at: split(at)!, by, how: e.how, who: e.withWho, reached: e.reached, reason: e.reason })),
    clientId: x.r.clientId,
    existingClient: x.r.clientId ? null : await matchOf(tx, x.r),
    minAge: rules.get(x.r.service) ?? null,
    centerServices: roleCan(roles, "settings", "read") ? await centerServicesOf(tx, x.r.regionalCenterId, x.r.service) : null,
    bcbas: open ? await bcbasOf(tx) : [],
    people: open ? await officePeople(tx) : [],
    today,
    nextWorkday: await nextWorkday(tx, today),
  };
}

/** D-117: what to do first, over every referral, whatever the list shows. */
async function todoOf(tx: Tx): Promise<ReferralTodo> {
  const who = { id: referrals.id, firstName: referrals.firstName, lastName: referrals.lastName };
  const late = await tx.select({ ...who, coordinator: referrals.coordinatorName, at: local(referrals.receivedAt) }).from(referrals).where(pastDue).orderBy(asc(referrals.respondBy));
  const due = await tx
    .select({ ...who, coordinator: referrals.coordinatorName, r: { nextStep: referrals.nextStep, nextOn: referrals.nextOn }, by: { id: nextStaff.id, name: nextStaff.name } })
    .from(referrals)
    .leftJoin(nextStaff, eq(nextStaff.id, referrals.nextStaffId))
    // A late first answer has its own line, whatever was planned for it.
    .where(sql`${referrals.nextOn} <= app.viewer_today() and not (${pastDue})`)
    .orderBy(asc(referrals.nextOn), asc(referrals.lastName));
  const unplanned = await tx
    .select({ ...who, lastContactOn: dayOf(lastContact) })
    .from(referrals)
    .where(sql`${referrals.status} in ('contacted', 'waitlisted') and ${referrals.nextStep} is null`)
    .orderBy(asc(referrals.receivedAt));
  const [none] = await tx.select({ n: sql<number>`count(*)::int` }).from(referrals).where(noAuthorization);
  return {
    late: late.map(({ at, ...x }) => ({ ...x, receivedAt: split(at)! })),
    due: due.map(({ r, by, ...x }) => ({ ...x, next: nextOut(r, by)! })),
    unplanned,
    noAuthorization: none!.n,
  };
}

/** Now and today on the reader's clock. */
export async function nowLocal(tx: Tx): Promise<{ now: string; today: string }> {
  const [t] = await tx.execute<{ now: string; today: string }>(sql`select ${viewerNow} as now, ${viewerToday} as today`);
  return t!;
}

async function activeCenter(tx: Tx, id: string) {
  const [center] = await tx.select({ id: regionalCenters.id }).from(regionalCenters).where(and(eq(regionalCenters.id, id), eq(regionalCenters.active, true)));
  if (!center) throw new Invalid("Choose a Regional Center");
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
  await activeCenter(tx, input.regionalCenterId);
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

export interface SentFile {
  name: string;
  bytes: Uint8Array;
  contentType: DocumentType;
}

/** The file in a form, checked by its own bytes. Null when the form has none. */
export async function sentFile(v: unknown): Promise<SentFile | null> {
  if (!(v instanceof File) || !v.size) return null;
  if (v.size > DOCUMENT_MAX_BYTES) throw new Invalid(FILE_TOO_LARGE);
  const bytes = new Uint8Array(await v.arrayBuffer());
  const contentType = sniff(bytes);
  if (!contentType) throw new Invalid("The file is not a PDF or a photo. Attach a PDF, or a JPEG, PNG or HEIC photo.");
  return { name: cleanName(v.name), bytes, contentType };
}

/** The words in a form. A ticked box may come as one field sent more than once (REF-02's risks). */
export const referralFields = (form: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(form).filter(([k, v]) => typeof v === "string" || (k === "risks" && Array.isArray(v) && v.every((x) => typeof x === "string"))));

/** REF-01, REF-03: a file stays with the referral it came with. Its storage key has IDs only. */
export async function keepFile(tx: Tx, storage: StorageAdapter, tenantId: string, referralId: string, file: SentFile, uploadedBy: string | null) {
  const id = randomUUID();
  const blobKey = referralFileKey(tenantId, referralId, id);
  await storage.put(blobKey, file.bytes, file.contentType);
  await tx.insert(referralFiles).values({
    id,
    referralId,
    fileName: file.name,
    contentType: file.contentType,
    sizeBytes: file.bytes.byteLength,
    sha256: createHash("sha256").update(file.bytes).digest("hex"),
    blobKey,
    uploadedBy,
  });
}

/** The agency's public website address, or null when it has none. */
export type WebsiteOf = (c: Context<Env>) => Promise<string | null>;

export interface ReferralOptions {
  storage: StorageAdapter;
  email: EmailAdapter;
  websiteOf: WebsiteOf;
  cardPlace: CardPlaceOf;
  /** The agency's look, for the email to the coordinator. */
  mailBrand: (c: Context<Env>) => Promise<MailBrand>;
}

export function referralRoutes(db: Db, { storage, email, websiteOf, cardPlace, mailBrand }: ReferralOptions) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const withFile = bodyLimit({ maxSize: DOCUMENT_MAX_BYTES + 64 * 1024, onError: (c) => fail(c, 400, "TOO_LARGE", FILE_TOO_LARGE) });

  /** The referral, locked for this change; refuses one that is final. Null when there is none. */
  async function openOne(tx: Tx, id: string) {
    const [ref] = await tx.select().from(referrals).where(eq(referrals.id, id)).for("update");
    if (!ref) return null;
    if (REFERRAL_FINAL.includes(ref.status)) throw new Invalid(`This referral is ${ref.status} and does not change`);
    return ref;
  }

  /** D-117: a next step is today or later, for someone who answers referrals. */
  async function planned(tx: Tx, next: ReferralNextInput, from: "today" | "tomorrow", label: string) {
    const { today } = await nowLocal(tx);
    if (next.on < (from === "today" ? today : addDays(today, 1))) throw new Invalid(`${label} must be ${from === "today" ? "today or later" : "after today"}`);
    if (next.on > addDays(today, PLAN_DAYS)) throw new Invalid(`${label} must be within a year`);
    if (next.staffId && !(await officePeople(tx)).some((p) => p.id === next.staffId)) throw new Invalid("Choose an active staff member who answers referrals");
    return { nextStep: next.step, nextOn: next.on, nextStaffId: next.staffId };
  }
  const NO_NEXT = { nextStep: null, nextOn: null, nextStaffId: null };
  const changed = (c: Context<Env>) => ({ updatedAt: sql`now()`, updatedBy: c.var.userId });
  const answered = (ref: { respondedAt: Date | null }) => (ref.respondedAt ? {} : { respondedAt: sql`now()` });
  const canEmail = (wanted: boolean, ref: { coordinatorEmail: string | null; coordinatorName: string }) => {
    if (wanted && !ref.coordinatorEmail) throw new Invalid(`${ref.coordinatorName} has no email address here. Add it to the referral, or call them.`);
  };

  /**
   * D-117: the coordinator hears the decision by email: the reference and the agency's phone number,
   * never a name, a reason or a note. The decision is saved already; the history says if the email went out.
   */
  async function tellCoordinator(c: Context<Env>, id: string, outcome: "accepted" | "waitlisted" | "declined") {
    const to = await inTenant(c, async (tx) => {
      const [ref] = await tx.select({ email: referrals.coordinatorEmail, clientId: referrals.clientId }).from(referrals).where(eq(referrals.id, id));
      const [settings] = await tx.select({ inbox: agencySettings.referralEmail }).from(agencySettings);
      return { ...ref!, inbox: settings?.inbox ?? null };
    });
    const brand = await mailBrand(c);
    const sent = await sendMail(email, referralAnswer, { reference: referralReference(id), outcome, phone: brand.phone }, { to: to.email!, brand, replyTo: to.inbox ?? undefined });
    await inTenant(c, async (tx) => {
      await tx.insert(referralEvents).values({ referralId: id, status: outcome, kind: "email", reached: sent, createdBy: c.var.userId });
      if (sent) await tx.insert(auditEvents).values(audit(c, "share", "referral", id, to.clientId, { with: "coordinator", outcome }));
    });
  }

  const answer = async (c: Context<Env>, id: string, found: boolean) => {
    const body = found ? await inTenant(c, (tx) => loadDetail(tx, id, c.var.roles)) : null;
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  };

  // ?view=open|waitlisted|accepted|declined|all  ?due=late (open only: the next step is late, DASH-02)  ?sort=  ?size=  ?page=
  // D-159: the next step due first is on top. An answered referral has none, so those keep the order below.
  const list = async (c: Context<Env>, f: Partial<Record<(typeof REFERRAL_LIST_QUERY)[number] | "q", string>>) => {
    const view = REFERRAL_VIEWS.find((v) => v === f.view) ?? "open";
    const late = view === "open" && f.due === "late";
    const words = (f.q ?? "").toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const website = await websiteOf(c);
    const body = await inTenant(c, async (tx): Promise<ReferralList> => {
      const grouped = await tx.select({ status: referrals.status, n: sql<number>`count(*)::int` }).from(referrals).groupBy(referrals.status);
      const counts = Object.fromEntries(
        REFERRAL_VIEWS.map((v) => [v, grouped.filter((g) => VIEW_STATUSES[v].includes(g.status)).reduce((sum, g) => sum + g.n, 0)]),
      ) as Record<ReferralView, number>;
      // REF-04: the late next steps. Counted always.
      const where: SQL = late ? lateStep : inArray(referrals.status, VIEW_STATUSES[view]);
      const [{ overdue }] = (await tx.select({ overdue: sql<number>`count(*)::int` }).from(referrals).where(lateStep)) as [{ overdue: number }];
      // New ones first, the least time left on top; then by the day of the next step, those with none on top (D-117).
      const order = {
        open: [sql`(${referrals.status} = 'new') desc`, sql`case when ${referrals.status} = 'new' then ${referrals.respondBy} end`, sql`${referrals.nextOn} asc nulls first`, asc(referrals.receivedAt)],
        waitlisted: [sql`${referrals.nextOn} asc nulls first`, asc(referrals.receivedAt)],
        accepted: [sql`${noAuthorization} desc`, sql`${decision("at")} desc`],
        declined: [sql`${decision("at")} desc`],
        all: [desc(referrals.receivedAt)],
      }[view];
      const rows = await referralQuery(tx).where(where).orderBy(...order);
      const rules = await eligibility(tx);
      const all = rows
        .map((x) => summaryOut(x, rules))
        .filter((x) => {
          const text = [x.firstName, x.lastName, x.coordinator.name, x.regionalCenter.name, x.regionalCenter.shortName].join(" ").toLocaleLowerCase();
          return words.every((w) => text.includes(w));
        });
      const sorted = sortRows(all, listSort(f.sort, REFERRAL_SORTS, REFERRAL_SORT_START), {
        person: (x) => `${x.firstName} ${x.lastName}`,
        step: (x) => (x.status === "new" ? 0 : x.next ? REFERRAL_NEXT_STEPS.indexOf(x.next.step) + 1 : null),
        due: (x) => (x.status === "new" ? stamp(x.respondBy) : x.next?.on),
        came: (x) => stamp(x.receivedAt),
        coordinator: (x) => x.coordinator.name,
      });
      const { items, page, total } = pageRows(sorted, f.page, listSize(f.size));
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
      await tx.insert(auditEvents).values(audit(c, "view", "referral", null, null, { list: view, count: items.length }));
      return {
        items,
        counts,
        page,
        pages: Math.max(1, Math.ceil(total / listSize(f.size))),
        total,
        month: { answered: m!.answered, averageMinutes: m!.average, late: m!.late },
        now: split(m!.now)!,
        formUrl: website ? `${website}/referral` : null,
        late: late ? overdue : null,
        overdue,
        todo: await todoOf(tx),
      };
    });
    return c.json(body);
  };
  r.get("/referrals", (c) => list(c, Object.fromEntries(REFERRAL_LIST_QUERY.map((k) => [k, c.req.query(k)]))));
  // The words typed in the search bar go in the body: a name in a URL is PHI.
  r.post("/referrals/search", async (c) => {
    const raw: unknown = await c.req.json().catch(() => null);
    if (typeof raw !== "object" || raw === null) return fail(c, 400, "VALIDATION", "Send a JSON object");
    const b = raw as Record<string, unknown>;
    return list(c, Object.fromEntries([...REFERRAL_LIST_QUERY, "q" as const].map((k) => [k, typeof b[k] === "string" ? b[k] : undefined])));
  });

  // D-117: everyone the agency knows as a coordinator, from individuals and earlier referrals. The newest phone and email win.
  r.get("/referrals/coordinators", async (c) => {
    const items = await inTenant(c, (tx) =>
      tx.execute<{ [K in keyof KnownCoordinator]: KnownCoordinator[K] }>(sql`
        select distinct on (x.center, lower(x.name)) x.center as "regionalCenterId", x.name, x.email, x.phone
        from (
          select r.regional_center_id as center, trim(r.coordinator_name) as name, r.coordinator_email as email, r.coordinator_phone as phone, r.received_at as at from app.referrals r
          union all
          select k.regional_center_id, trim(k.coordinator_name), k.coordinator_email, k.coordinator_phone, k.updated_at from app.clients k where k.coordinator_name is not null
        ) x
        where x.name <> '' and x.center is not null
        order by x.center, lower(x.name), (x.phone is not null) desc, (x.email is not null) desc, x.at desc`),
    );
    return c.json({ items: [...items] } satisfies { items: KnownCoordinator[] });
  });

  // D-117: is this person here already? Asked while a referral is typed in. The name goes in the body, never in an address.
  r.post("/referrals/same-person", async (c) => {
    const who = parseSamePerson(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx): Promise<SamePerson> => {
      const client = await matchOf(tx, who);
      const [ref] = await tx
        .select({ id: referrals.id, firstName: referrals.firstName, lastName: referrals.lastName, at: local(referrals.receivedAt) })
        .from(referrals)
        .where(and(inArray(referrals.status, ["new", "contacted", "waitlisted"]), sql`(${sameName(referrals, who)} or coalesce(${referrals.uci} = ${who.uci}::text, false))`))
        .orderBy(desc(referrals.receivedAt))
        .limit(1);
      if (client) await tx.insert(auditEvents).values(audit(c, "view", "client", client.id, client.id, { samePerson: true }));
      if (ref) await tx.insert(auditEvents).values(audit(c, "view", "referral", ref.id, null, { samePerson: true }));
      return { client, referral: ref ? { id: ref.id, firstName: ref.firstName, lastName: ref.lastName, receivedAt: split(ref.at)! } : null };
    });
    return c.json(body);
  });

  r.get("/referrals/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx) => {
      const d = await loadDetail(tx, id, c.var.roles);
      if (d) await tx.insert(auditEvents).values(audit(c, "view", "referral", id, d.clientId));
      return d;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // REF-03: a referral that came by email or phone, with its PDF when there is one. The clock runs from when it arrived (REF-04).
  r.post("/referrals", withFile, async (c) => {
    const isForm = c.req.header("content-type")?.startsWith("multipart/form-data") ?? false;
    const form = isForm ? await c.req.parseBody({ all: true }).catch(() => null) : null;
    const fields = form && referralFields(form);
    const input = parseReferral(isForm ? fields && { ...fields, receivedAt: { day: fields.day, time: fields.time } } : await c.req.json().catch(() => null));
    const file = await sentFile(form?.file);
    const body = await inTenant(c, async (tx) => {
      const t = await nowLocal(tx);
      if (stamp(input.receivedAt) > t.now) throw new Invalid("The time received cannot be in the future");
      if (input.receivedAt.day < addDays(t.today, -LATE_LOG_DAYS)) throw new Invalid(`A referral can be logged up to ${LATE_LOG_DAYS} days after it arrived`);
      const { id } = await insertReferral(tx, input, c.var.userId);
      if (file) await keepFile(tx, storage, c.var.tenantId, id, file, c.var.userId);
      await tx.insert(auditEvents).values(audit(c, "create", "referral", id, null, { source: input.source, service: input.service, file: Boolean(file) }));
      return loadDetail(tx, id, c.var.roles);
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

  // D-117: fix a detail while the referral is open. How, when and why it came stay as they arrived.
  r.patch("/referrals/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseReferralDetails(await c.req.json().catch(() => null));
    const found = await inTenant(c, async (tx) => {
      const ref = await openOne(tx, id);
      if (!ref) return false;
      const fields = changedFields(ref, input);
      if (!fields.length) return true;
      if (fields.includes("regionalCenterId")) await activeCenter(tx, input.regionalCenterId!);
      await tx.update(referrals).set({ ...input, ...changed(c) }).where(eq(referrals.id, id));
      await tx.insert(referralEvents).values({ referralId: id, status: ref.status, kind: "details", createdBy: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "update", "referral", id, null, { fields }));
      return true;
    });
    return answer(c, id, found);
  });

  // D-117: a file that came later, such as the IPP.
  r.post("/referrals/:id/files", withFile, async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const file = await sentFile((await c.req.parseBody().catch(() => null))?.file);
    if (!file) throw new Invalid("Choose a file");
    const found = await inTenant(c, async (tx) => {
      const ref = await openOne(tx, id);
      if (!ref) return false;
      await keepFile(tx, storage, c.var.tenantId, id, file, c.var.userId);
      await tx.insert(referralEvents).values({ referralId: id, status: ref.status, kind: "file", createdBy: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "update", "referral", id, null, { file: true, contentType: file.contentType, sizeBytes: file.bytes.byteLength }));
      return true;
    });
    return answer(c, id, found);
  });

  // REF-05, D-117: a contact and what comes next. Only a talk with the coordinator stops the clock: a
  // message, or a talk with the family, leaves it running. A talk also takes a referral off the waitlist.
  r.post("/referrals/:id/contact", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseReferralContact(await c.req.json().catch(() => null));
    const found = await inTenant(c, async (tx) => {
      const ref = await openOne(tx, id);
      if (!ref) return false;
      const next = await planned(tx, input.next, "today", "The next step");
      const talked = input.reached && input.who === "coordinator";
      const status = talked ? "contacted" : ref.status;
      await tx
        .update(referrals)
        .set({ status, ...next, ...(talked ? answered(ref) : {}), ...changed(c) })
        .where(eq(referrals.id, id));
      await tx.insert(referralEvents).values({ referralId: id, status, kind: "contact", how: input.how, withWho: input.who, reached: input.reached, note: input.note, createdBy: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "update", "referral", id, null, { contact: input.how, reached: input.reached, status }));
      return true;
    });
    return answer(c, id, found);
  });

  // REF-05, D-117: the waitlist, with a day to look again. Waitlisting again gives it a new day.
  r.post("/referrals/:id/waitlist", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseReferralWaitlist(await c.req.json().catch(() => null));
    const found = await inTenant(c, async (tx) => {
      const ref = await openOne(tx, id);
      if (!ref) return false;
      canEmail(input.email, ref);
      const next = await planned(tx, { step: "look_again", on: input.lookAgainOn, staffId: input.staffId }, "tomorrow", "The day to look again");
      await tx.update(referrals).set({ status: "waitlisted", ...next, ...answered(ref), ...changed(c) }).where(eq(referrals.id, id));
      await tx.insert(referralEvents).values({ referralId: id, status: "waitlisted", reason: input.reason, note: input.note, createdBy: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "update", "referral", id, null, { status: "waitlisted", reason: input.reason }));
      return true;
    });
    if (found && input.email) await tellCoordinator(c, id, "waitlisted");
    return answer(c, id, found);
  });

  // REF-05: a decline is final.
  r.post("/referrals/:id/decline", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseReferralDecline(await c.req.json().catch(() => null));
    const found = await inTenant(c, async (tx) => {
      const ref = await openOne(tx, id);
      if (!ref) return false;
      canEmail(input.email, ref);
      await tx.update(referrals).set({ status: "declined", ...NO_NEXT, ...answered(ref), ...changed(c) }).where(eq(referrals.id, id));
      await tx.insert(referralEvents).values({ referralId: id, status: "declined", reason: input.reason, note: input.note, createdBy: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "update", "referral", id, null, { status: "declined", reason: input.reason }));
      return true;
    });
    if (found && input.email) await tellCoordinator(c, id, "declined");
    return answer(c, id, found);
  });

  // REF-06: accepting makes the client from the referral, so nothing is typed twice.
  // A referral for someone already on file (the same UCI, or the person the office says it is) adds the service to their record.
  r.post("/referrals/:id/accept", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const raw = await c.req.json().catch(() => null);
    const input = parseReferralAccept(raw);
    const { prefix } = await cardPlace(c);
    const found = await inTenant(c, async (tx) => {
      const ref = await openOne(tx, id);
      if (!ref) return false;
      canEmail(input.email ?? false, ref);
      if (input.bcbaId) {
        const [bcba] = await tx.select({ roles: staff.roles }).from(staff).where(and(eq(staff.id, input.bcbaId), eq(staff.active, true)));
        if (!bcba?.roles.includes("bcba")) throw new Invalid("Choose an active BCBA");
        await guardAssignment(tx, input.bcbaId, acknowledges(raw));
      }
      const match = await matchOf(tx, ref);
      // The same UCI is the same person. With the same name and birth date only, the office says so.
      if (input.sameAs && input.sameAs !== match?.id) throw new Invalid("That individual does not match this referral. Open the referral again.");
      const linked = match && (match.by === "uci" || input.sameAs) ? match.id : null;
      const [existing] = linked ? await tx.select().from(clients).where(eq(clients.id, linked)) : [];
      let clientId: string;
      if (existing) {
        clientId = existing.id;
        await tx
          .update(clients)
          .set({
            services: [...new Set([...existing.services, ...input.services])],
            ...(existing.uci || !ref.uci ? {} : { uci: ref.uci }),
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
        // REF-06: the parent or guardian the coordinator named becomes the first contact, in the home language, when there is a number to call.
        if (canBeContact(ref)) {
          const relationship = GUARDIAN_TO_CONTACT[ref.guardianRole ?? "other"];
          const [contact] = await tx
            .insert(clientContacts)
            .values({
              clientId,
              name: ref.guardianName!,
              relationship,
              phone: ref.guardianPhone,
              language: ref.language,
              contactBy: ["call"],
              createdBy: c.var.userId,
              updatedBy: c.var.userId,
            })
            .returning({ id: clientContacts.id });
          await tx.insert(auditEvents).values(audit(c, "create", "contact", contact!.id, clientId, { relationship, referral: id }));
        }
      }
      // CLIENT-04: every active client has a visit code, so the first visit can be scanned. A discharged one who comes back gets a new one.
      const card = await ensureCard(tx, clientId, prefix, c.var.userId);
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
        .set({ status: "accepted", clientId, ...NO_NEXT, ...answered(ref), ...changed(c) })
        .where(eq(referrals.id, id));
      await tx.insert(referralEvents).values({ referralId: id, status: "accepted", note: input.note, createdBy: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "update", "referral", id, clientId, { status: "accepted", linked: Boolean(existing) }));
      // AUTH-01: no visit starts without an authorization, so whoever accepts gets a task to ask for it.
      if (input.task && c.var.userId) {
        const [task] = await tx
          .insert(tasks)
          .values({ title: input.task, dueOn: await nextWorkday(tx, await agencyToday(tx)), assigneeId: c.var.userId, clientId, createdBy: c.var.userId })
          .returning({ id: tasks.id });
        await tx.insert(auditEvents).values(audit(c, "create", "task", task!.id, clientId, { repeat: "none", own: true, referral: id }));
      }
      return true;
    });
    if (found && input.email) await tellCoordinator(c, id, "accepted");
    return answer(c, id, found);
  });

  return r;
}
