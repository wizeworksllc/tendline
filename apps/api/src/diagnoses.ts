// CLIENT-09: what a client is diagnosed with, on the Profile tab of their
// record. Every read and change writes an audit event (PLAT-03) that never
// holds the diagnosis itself. A removed one is archived, not deleted.
import { Hono, type Context } from "hono";
import { and, asc, eq, isNull } from "drizzle-orm";
import { auditEvents, clientDiagnoses, clients, withTenant, type Db, type Tx } from "@tendline/db";
import type { ClientDiagnoses, DiagnosisInput } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { Invalid, parseDiagnosis } from "./parse.ts";

const NO_CLIENT = "No individual with that ID";
const NO_DIAGNOSIS = "No diagnosis with that ID";
const ON_RECORD = "This diagnosis is already on the record";

export async function diagnosesOf(tx: Tx, clientId: string): Promise<ClientDiagnoses | null> {
  const [client] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, clientId));
  if (!client) return null;
  const items = await tx
    .select({ id: clientDiagnoses.id, name: clientDiagnoses.name, code: clientDiagnoses.code, diagnosedOn: clientDiagnoses.diagnosedOn })
    .from(clientDiagnoses)
    .where(and(eq(clientDiagnoses.clientId, clientId), isNull(clientDiagnoses.archivedAt)))
    .orderBy(asc(clientDiagnoses.createdAt), asc(clientDiagnoses.name));
  return { items };
}

/** The new diagnosis's ID, or null when the record already names it. */
export async function addDiagnosis(tx: Tx, clientId: string, input: DiagnosisInput, by: string | null): Promise<string | null> {
  const [row] = await tx
    .insert(clientDiagnoses)
    .values({ ...input, clientId, createdBy: by, updatedBy: by })
    .onConflictDoNothing()
    .returning({ id: clientDiagnoses.id });
  return row?.id ?? null;
}

export function diagnosisRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const current = (clientId: string, id: string) => and(eq(clientDiagnoses.id, id), eq(clientDiagnoses.clientId, clientId), isNull(clientDiagnoses.archivedAt));

  r.get("/clients/:id/diagnoses", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const body = await inTenant(c, async (tx) => {
      const list = await diagnosesOf(tx, id);
      if (list) await tx.insert(auditEvents).values(audit(c, "view", "diagnosis", null, id, { count: list.items.length }));
      return list;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_CLIENT);
  });

  r.post("/clients/:id/diagnoses", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const input = parseDiagnosis(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      if (!(await diagnosesOf(tx, id))) return null;
      const added = await addDiagnosis(tx, id, input, c.var.userId);
      if (!added) throw new Invalid(ON_RECORD);
      await tx.insert(auditEvents).values(audit(c, "create", "diagnosis", added, id));
      return diagnosesOf(tx, id);
    });
    return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", NO_CLIENT);
  });

  r.put("/clients/:id/diagnoses/:diagnosisId", async (c) => {
    const { id, diagnosisId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(diagnosisId)) return fail(c, 404, "NOT_FOUND", NO_DIAGNOSIS);
    const input = parseDiagnosis(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const list = await diagnosesOf(tx, id);
      if (!list?.items.some((d) => d.id === diagnosisId)) return null;
      if (list.items.some((d) => d.id !== diagnosisId && d.name.toLowerCase() === input.name.toLowerCase())) throw new Invalid(ON_RECORD);
      await tx.update(clientDiagnoses).set({ ...input, updatedAt: new Date(), updatedBy: c.var.userId }).where(current(id, diagnosisId));
      await tx.insert(auditEvents).values(audit(c, "update", "diagnosis", diagnosisId, id));
      return diagnosesOf(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_DIAGNOSIS);
  });

  r.post("/clients/:id/diagnoses/:diagnosisId/archive", async (c) => {
    const { id, diagnosisId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(diagnosisId)) return fail(c, 404, "NOT_FOUND", NO_DIAGNOSIS);
    const body = await inTenant(c, async (tx) => {
      const [row] = await tx
        .update(clientDiagnoses)
        .set({ archivedAt: new Date(), updatedAt: new Date(), updatedBy: c.var.userId })
        .where(current(id, diagnosisId))
        .returning({ id: clientDiagnoses.id });
      if (!row) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "diagnosis", diagnosisId, id, { archived: true }));
      return diagnosesOf(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_DIAGNOSIS);
  });

  return r;
}
