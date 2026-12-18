// Local development only: six weeks of audit entries (PLAT-03), so the audit
// log reads like a working agency's. Each person signs in on working days and
// opens the records their role uses; consultants' visit check-ins come from a
// field device; billing exports reports; and Tendline support used break-glass
// access once. All of it points at the seeded synthetic records.
import { sql, type SQL } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { auditEvents } from "../schema.ts";
import { random } from "./random.ts";

const DAYS = 42;
const REPORTS = ["hours", "verification", "referrals", "authorizations", "billing", "crisis", "credentials", "deadlines"];

/** A row to insert, its time written in the agency's zone. */
type NewEvent = Omit<typeof auditEvents.$inferInsert, "at"> & { at: SQL };

export async function seedAudit(tx: Tx, slug: string): Promise<number> {
  const [existing] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.audit_events where entity <> 'audit_log'`);
  if (existing!.n > 20) return 0;
  const r = random(`${slug}:audit`);
  const people = await tx.execute<{ id: string; roles: string[] }>(sql`select id, roles from app.staff where active order by name`);
  const clients = (await tx.execute<{ id: string }>(sql`select id from app.clients where status = 'active'`)).map((c) => c.id);
  const plans = await tx.execute<{ id: string; client_id: string }>(sql`select id, client_id from app.plans`);
  const centers = (await tx.execute<{ id: string }>(sql`select id from app.regional_centers where active`)).map((c) => c.id);
  const visits = await tx.execute<{ id: string; staff_id: string; client_id: string; day: string; time: string }>(sql`
    select id, staff_id, client_id, to_char(coalesce(check_in_at, scheduled_start), 'YYYY-MM-DD') as day,
      to_char(coalesce(check_in_at, scheduled_start), 'HH24:MI') as time
    from app.visits
    where check_in_at is not null and check_in_at >= current_date - ${DAYS}::int and check_in_at < now()`);
  const days = await tx.execute<{ day: string }>(sql`
    select to_char(d, 'YYYY-MM-DD') as day from generate_series(current_date - ${DAYS}::int, current_date - 1, interval '1 day') d
    where extract(isodow from d) < 6`);
  if (!people.length || !clients.length) return 0;

  const at = (day: string, time: string) => sql`(${day}::date + ${time}::time)::timestamp::timestamptz`;
  const clock = (from: number, to: number) => {
    const m = r.int(from * 60, to * 60);
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  };
  const rows: NewEvent[] = [];
  const add = (e: Omit<NewEvent, "actorType"> & { actorType?: NewEvent["actorType"] }) => rows.push({ actorType: "staff", detail: {}, ...e });

  for (const { day } of days) {
    for (const p of people) {
      if (r.next() < 0.08) continue; // a day off
      const has = (role: string) => p.roles.includes(role);
      const actor = { actorId: p.id };
      add({ ...actor, action: "sign_in", entity: "session", entityId: null, at: at(day, clock(7.5, 9)) });
      for (let i = r.int(1, has("operations") || has("owner") ? 5 : 2); i > 0; i--) {
        add({ ...actor, action: "view", entity: "client", clientId: r.pick(clients), entityId: null, at: at(day, clock(8, 17)) });
      }
      for (const v of visits.filter((x) => x.staff_id === p.id && x.day === day)) {
        add({ ...actor, action: "update", entity: "visit", entityId: v.id, clientId: v.client_id, deviceId: `field-${p.id.slice(0, 8)}`, detail: { status: "in_progress" }, at: at(day, v.time) });
      }
      if (has("bcba") && plans.length && r.next() < 0.5) {
        const plan = r.pick(plans);
        add({ ...actor, action: r.next() < 0.2 ? "sign" : "update", entity: "plan", entityId: plan.id, clientId: plan.client_id, detail: { fields: ["sections"] }, at: at(day, clock(9, 16)) });
      }
      if ((has("operations") || has("owner")) && r.next() < 0.3) {
        add({ ...actor, action: "view", entity: "report", entityId: null, detail: { report: r.pick(REPORTS) }, at: at(day, clock(9, 17)) });
      }
      if (has("operations") && r.next() < 0.25) {
        add({ ...actor, action: "view", entity: "referral", entityId: null, detail: { list: "open", count: r.int(2, 6) }, at: at(day, clock(8, 12)) });
      }
      if (has("billing")) {
        add({ ...actor, action: "view", entity: "invoice", entityId: null, detail: { list: "billing" }, at: at(day, clock(8, 11)) });
        if (centers.length && r.next() < 0.15) {
          add({ ...actor, action: "view", entity: "invoice", entityId: null, detail: { center: r.pick(centers) }, at: at(day, clock(11, 16)) });
        }
        if (r.next() < 0.1) {
          add({ ...actor, action: "export", entity: "report", entityId: null, detail: { report: "billing" }, at: at(day, clock(13, 17)) });
        }
      }
    }
  }
  // Tendline support read the agency's data once, with a reason, to fix an export.
  const glass = days.at(-9)?.day ?? days[0]!.day;
  add({
    actorType: "platform",
    actorId: null,
    action: "break_glass",
    entity: "session",
    entityId: null,
    detail: { reason: "Billing export error" },
    at: at(glass, "14:00"),
  });

  for (let i = 0; i < rows.length; i += 500) await tx.insert(auditEvents).values(rows.slice(i, i + 500));
  return rows.length;
}
