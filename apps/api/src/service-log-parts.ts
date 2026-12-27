// What the office's and the consultant's Service logs share (D-154): the month,
// service and individual a list is narrowed to, the individuals words match, and
// the visits the notice pill lists.
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { approvals, authorizations, clients, facilities, staff, vendorServices, visits, type Tx } from "@tendline/db";
import {
  CLIENT_SERVICES,
  SERVICE_LOG_NOTICE_ROWS,
  SERVICE_LOG_PEOPLE_MAX,
  USAGE_WHO,
  type ApprovalEntry,
  type ServiceLogNotice,
  type ServiceLogNoticeKey,
  type ServiceLogPerson,
} from "@tendline/contracts";
import { UUID } from "./http.ts";
import { local } from "./time.ts";
import { visitsBy } from "./usage.ts";
import { entryOut, HAS_SERVICE_LOG, rowsQuery, summaryOut } from "./visits.ts";

const MONTH = /^20\d{2}-(0[1-9]|1[0-2])$/;

export interface NarrowedTo {
  month?: string | undefined;
  service?: string | undefined;
  staff?: string | undefined;
  client?: string | undefined;
  /** D-161: the visits of the people at this community partner now, and those authorized by this Regional Center. */
  facility?: string | undefined;
  center?: string | undefined;
  /** The people at the community partners this private-pay customer pays for. */
  customer?: string | undefined;
  /** Words typed: a name, a UCI, the consultant, the service or what was done. */
  q?: string | undefined;
  /** Whose work it is: consultants or supervisors, as the usage tiles split it (D-156). */
  who?: string | undefined;
}

/** The visits these filters leave. The month is the one a visit's usage counts in (VISIT-31). A value it can't read narrows nothing. */
export function narrowed(tx: Tx, by: NarrowedTo): SQL | undefined {
  const kind = CLIENT_SERVICES.find((x) => x === by.service);
  const who = USAGE_WHO.find((x) => x === by.who);
  return and(
    by.month && MONTH.test(by.month) ? sql`to_char(${visits.scheduledStart}, 'YYYY-MM') = ${by.month}` : undefined,
    kind ? inArray(visits.authorizationId, tx.select({ id: authorizations.id }).from(authorizations).innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId)).where(eq(vendorServices.kind, kind))) : undefined,
    by.staff && UUID.test(by.staff) ? eq(visits.staffId, by.staff) : undefined,
    by.client && UUID.test(by.client) ? eq(visits.clientId, by.client) : undefined,
    by.facility && UUID.test(by.facility) ? inArray(visits.clientId, tx.select({ id: clients.id }).from(clients).where(eq(clients.facilityId, by.facility))) : undefined,
    by.center && UUID.test(by.center) ? inArray(visits.authorizationId, tx.select({ id: authorizations.id }).from(authorizations).innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId)).where(eq(vendorServices.regionalCenterId, by.center))) : undefined,
    by.customer && UUID.test(by.customer)
      ? inArray(visits.clientId, tx.select({ id: clients.id }).from(clients).innerJoin(facilities, eq(facilities.id, clients.facilityId)).where(eq(facilities.customerId, by.customer)))
      : undefined,
    by.q ? holding(tx, by.q) : undefined,
    who ? sql`${visits.id} in ${visitsBy(who)}` : undefined,
  );
}

const likeOf = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

/** The visits that hold these words: who it was for, their UCI, who went, the service, or what was done. */
function holding(tx: Tx, q: string): SQL {
  const like = likeOf(q);
  return or(
    inArray(visits.clientId, tx.select({ id: clients.id }).from(clients).where(or(ilike(sql`${clients.firstName} || ' ' || ${clients.lastName}`, like), ilike(clients.uci, like)))),
    inArray(visits.staffId, tx.select({ id: staff.id }).from(staff).where(ilike(staff.name, like))),
    inArray(visits.authorizationId, tx.select({ id: authorizations.id }).from(authorizations).innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId)).where(ilike(vendorServices.name, like))),
    ilike(visits.servicesPerformed, like),
  )!;
}

/** What a request narrows the list to; from the address, or from a search's body. */
export const narrowOf = (get: (key: string) => string | undefined): NarrowedTo => ({ month: get("month"), staff: get("staff"), service: get("service"), client: get("client"), who: get("who"), facility: get("facility"), center: get("center"), customer: get("customer") });

const PERSON = { id: clients.id, firstName: clients.firstName, lastName: clients.lastName, uci: clients.uci };
const withLog = (tx: Tx, where: SQL | undefined) => inArray(clients.id, tx.select({ id: visits.clientId }).from(visits).where(and(HAS_SERVICE_LOG, where)));

/** Who ?client= names, when a visit within `where` is theirs. */
export async function personAsked(tx: Tx, id: string | undefined, where?: SQL): Promise<ServiceLogPerson | null> {
  if (!id || !UUID.test(id)) return null;
  const [found] = await tx.select(PERSON).from(clients).where(and(eq(clients.id, id), inArray(clients.id, tx.select({ id: visits.clientId }).from(visits).where(where))));
  return found ?? null;
}

/** The individuals with a service log whose name or UCI has these words. */
export function peopleMatching(tx: Tx, q: string, where?: SQL): Promise<ServiceLogPerson[]> {
  const like = likeOf(q);
  return tx
    .select(PERSON)
    .from(clients)
    .where(and(or(ilike(sql`${clients.firstName} || ' ' || ${clients.lastName}`, like), ilike(clients.uci, like)), withLog(tx, where)))
    .orderBy(asc(clients.firstName), asc(clients.lastName))
    .limit(SERVICE_LOG_PEOPLE_MAX);
}

/** Each visit's latest decision. */
export async function latestOf(tx: Tx, ids: string[]): Promise<Map<string, ApprovalEntry>> {
  if (!ids.length) return new Map();
  const decisions = await tx
    .selectDistinctOn([approvals.visitId], { a: approvals, at: local(approvals.decidedAt), name: staff.name })
    .from(approvals)
    .leftJoin(staff, eq(staff.id, approvals.decidedBy))
    .where(inArray(approvals.visitId, ids))
    .orderBy(approvals.visitId, desc(approvals.decidedAt));
  return new Map(decisions.map((d) => [d.a.visitId, entryOut(d)]));
}

/** The pill's groups. Every visit's ID, and the ones waiting longest in full. */
export async function noticesOf(tx: Tx, groups: Record<ServiceLogNoticeKey, SQL>, where?: SQL): Promise<ServiceLogNotice[]> {
  const out: ServiceLogNotice[] = [];
  for (const key of ["todo", "sent_back"] as const) {
    const ids = (await tx.select({ id: visits.id }).from(visits).where(and(groups[key], where)).orderBy(asc(visits.scheduledStart), asc(visits.id))).map((x) => x.id);
    if (!ids.length) continue;
    const rows = await rowsQuery(tx, inArray(visits.id, ids.slice(0, SERVICE_LOG_NOTICE_ROWS)));
    const latest = key === "sent_back" ? await latestOf(tx, rows.map((r) => r.v.id)) : new Map<string, ApprovalEntry>();
    out.push({ key, ids, items: rows.map((r) => ({ visit: summaryOut(r), comment: latest.get(r.v.id)?.comment ?? null })) });
  }
  return out;
}
