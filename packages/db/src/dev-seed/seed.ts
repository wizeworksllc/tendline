// Synthetic data for development: fills every agency with synthetic staff, clients,
// authorizations, cards and visits (visits.ts), so each screen has realistic
// data. Deterministic: the same agency always gets the same people. Runs only
// where synthetic data is allowed (../synthetic.ts): a local database, or the
// dev cluster's tendline_dev.
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { Language } from "@tendline/contracts";
import { connect } from "../client.ts";
import { authorizations, clients, credentials, credentialTypes, regionalCenters, staff, tenants, vendorServices } from "../schema.ts";
import { withTenant } from "../tenant.ts";
import { syntheticDataAllowed } from "../synthetic.ts";
import type { Tx } from "../client.ts";
import { CITIES, CLIENT_LANGUAGE_WEIGHTS, FIELD_LOGIN, FIRST_NAMES, LAST_NAMES, PORTAL_FAMILY_EMAIL, REVIEW_LOGIN, STAFF_NAMES, STREETS, TESTER_PARENTS, TESTER_STAFF } from "./names.ts";
import { random } from "./random.ts";
import { seedApprovals } from "./approvals.ts";
import { seedBilling } from "./billing.ts";
import { seedPlans } from "./plans.ts";
import { seedFamilyGoals, seedGoals, seedReportDeadlines, seedSupervision } from "./clinical.ts";
import { fillFamilyCharts } from "./family-visits.ts";
import { seedCrisis } from "./crisis.ts";
import { seedTasks } from "./tasks.ts";
import { seedMessages } from "./messages.ts";
import { seedQuestions } from "./questions.ts";
import { seedWebsiteMessages } from "./website-messages.ts";
import { seedIncidents } from "./incidents.ts";
import { seedReferrals } from "./referrals.ts";
import { seedSupervisorVisits } from "./supervisor-visits.ts";
import { seedTargets } from "./targets.ts";
import { seedAudit } from "./audit.ts";
import { repairVisits, seedVisits } from "./visits.ts";
import { repairMonthlyUnits } from "./monthly-units.ts";
import { seedPartnerServices } from "./partner-services.ts";
import { seedSchedules } from "./schedules.ts";
import { seedTime } from "./time.ts";
import { seedTimeOff } from "./time-off.ts";
import { seedFacilities, seedFacilityHours, seedFacilitySessions } from "./facilities.ts";
import { seedNotes } from "./notes.ts";
import { seedPeople } from "./people.ts";
import { seedDiagnoses } from "./diagnoses.ts";
import { seedDocuments, type PutFile } from "./documents.ts";
import { seedChecklists, seedStaffFiles } from "./staff-files.ts";
import { seedCalendar } from "./calendar.ts";
import { seedCalendarSync, switchOnCalendarSync } from "./calendar-sync.ts";
import { refreshFacilityGuides, seedContent, seedFacilityGuides, seedReads } from "./content.ts";
import { seedFieldDay } from "./field.ts";
import { fillPaidMiles, fillTrips, seedPayroll } from "./payroll.ts";
import { seedPortal } from "./portal.ts";
import { seedTesters } from "./testers.ts";
import { seedPlaces } from "./places.ts";
import { seedStorage } from "./storage.ts";
import { seedPrivatePay } from "./private-pay.ts";
import { DEV_COURSES, seedStaffTraining } from "./training.ts";
import { changedOnScreens, seedCourseDraft } from "./built-courses.ts";
import { fileURLToPath } from "node:url";
import { loadCourse } from "../courses.ts";

const DAY = 86_400_000;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);

const STAFF_PLAN: { roles: ("owner" | "operations" | "billing" | "bcba" | "consultant" | "crisis")[]; title: string; active?: false }[] = [
  { roles: ["owner"], title: "Owner" },
  { roles: ["operations"], title: "Operations manager" },
  { roles: ["billing"], title: "Billing specialist" },
  { roles: ["bcba"], title: "BCBA supervisor" },
  { roles: ["bcba"], title: "BCBA supervisor" },
  { roles: ["bcba"], title: "BCBA supervisor" },
  { roles: ["consultant", "crisis"], title: "Behavior consultant" },
  { roles: ["consultant"], title: "Behavior consultant" },
  { roles: ["consultant", "crisis"], title: "Behavior consultant" },
  { roles: ["consultant"], title: "Behavior consultant" },
  { roles: ["consultant"], title: "Behavior consultant" },
  { roles: ["consultant", "crisis"], title: "Behavior consultant" },
  { roles: ["consultant"], title: "Behavior consultant" },
  { roles: ["consultant"], title: "Behavior consultant", active: false },
  { roles: ["bcba"], title: "BCBA supervisor", active: false },
];
const STAFF_LANGUAGES: Language[][] = [["en"], ["en", "es"], ["en", "es"], ["en", "hmn"], ["en", "pa"], ["en", "hy"]];
const REGIONS = ["CV North", "CV South", "LA"];

async function seedTenant(tx: Tx, slug: string, clientCount: number, today: Date): Promise<number> {
  // An agency that already has clients or staff (one set up through the console) is left as it is.
  const existing = await tx.select({ id: clients.id }).from(clients).limit(1);
  const people = await tx.select({ id: staff.id }).from(staff).limit(1);
  if (existing.length || people.length) return 0;
  const r = random(slug);
  const domain = `${slug}.example.org`;

  const team = await tx
    .insert(staff)
    .values(
      STAFF_PLAN.map((p, i) => {
        const name = STAFF_NAMES[i % STAFF_NAMES.length]!;
        const email = `${name.toLowerCase().normalize("NFD").replace(/[^\p{L}\s]/gu, "").replace(/\s+/g, ".")}@${domain}`;
        return {
          name,
          email,
          roles: p.roles,
          title: p.title,
          region: r.pick(REGIONS),
          active: p.active ?? true,
          phone: `(559) 555-02${String(i).padStart(2, "0")}`,
          languages: r.pick(STAFF_LANGUAGES),
          startDate: isoDay(addDays(today, -r.int(120, 2400))),
        };
      }),
    )
    .returning();
  const bcbas = team.filter((s) => s.roles.includes("bcba") && s.active);

  // Consultants report to a BCBA; BCBAs and office staff to Operations.
  const ops = team.find((s) => s.roles.includes("operations"))!;
  for (const s of team) {
    const supervisor = s.roles.includes("consultant") ? r.pick(bcbas) : s.roles.includes("owner") || s.id === ops.id ? null : ops;
    if (supervisor) await tx.update(staff).set({ supervisorId: supervisor.id }).where(eq(staff.id, s.id));
  }

  // STAFF-02: everyone who sees clients has every required credential on file. Most are current, a few expire
  // soon, and one consultant's renewal slipped: one credential lapsed a few days ago, the one warning to act on.
  const types = await tx.select().from(credentialTypes).where(eq(credentialTypes.active, true));
  const creds: (typeof credentials.$inferInsert)[] = [];
  team.forEach((s, i) => {
    let lapsed = false;
    for (const t of types.filter((ty) => ty.requiredFor.some((role) => s.roles.includes(role)))) {
      const roll = r.next();
      const lapses = s.active && i === 9 && t.expires && !lapsed;
      if (lapses) lapsed = true;
      const expires = !t.expires
        ? null
        : lapses
          ? addDays(today, -r.int(3, 20)) // lapsed
          : roll < 0.12
            ? addDays(today, r.int(5, 29)) // expiring soon
            : addDays(today, r.int(60, 700));
      // Issued two years before it expires, or some time ago for one that does not expire.
      const issued = expires ? addDays(expires, -365 * 2) : addDays(today, -r.int(30, 600));
      creds.push({
        staffId: s.id,
        credentialTypeId: t.id,
        number: t.expires ? `${t.name.slice(0, 2).toUpperCase()}-${r.int(100000, 999999)}` : null,
        issuedOn: isoDay(issued),
        expiresOn: expires ? isoDay(expires) : null,
      });
    }
  });
  if (creds.length) await tx.insert(credentials).values(creds);

  const centers = await tx.select().from(regionalCenters).where(eq(regionalCenters.active, true));
  const services = await tx.select().from(vendorServices).where(eq(vendorServices.active, true));
  if (!centers.length) return 0;
  const usedUci = new Set<string>();
  // Each center has a few Service Coordinators, each with many clients.
  const coordinatorPool = new Map(
    centers.map((c) => {
      const short = (c.shortName ?? "rc").toLowerCase();
      const pool = Array.from({ length: r.int(3, 5) }, () => {
        const first = r.pick(FIRST_NAMES);
        const last = r.pick(LAST_NAMES);
        return {
          coordinatorName: `${first} ${last}`,
          coordinatorEmail: `${first.charAt(0)}${last}@${short}.example.org`.toLowerCase().replace(/[^a-z0-9@.]/g, ""),
          coordinatorPhone: `(559) 555-01${String(r.int(0, 99)).padStart(2, "0")}`,
        };
      });
      return [c.id, pool] as const;
    }),
  );

  for (let i = 0; i < clientCount; i++) {
    const center = centers[Math.floor(r.next() ** 1.6 * centers.length)]!;
    const county = center.counties.length ? r.pick(center.counties) : "Fresno";
    const [city, zip] = r.pick(CITIES[county] ?? CITIES.Fresno!);
    let uci = String(r.int(1_000_000, 9_999_999));
    while (usedUci.has(uci)) uci = String(r.int(1_000_000, 9_999_999));
    usedUci.add(uci);
    const roll = r.next();
    const status = roll < 0.84 ? "active" : roll < 0.92 ? "on_hold" : "discharged";
    const wantCrisis = r.next() < 0.6;
    const clientServices: ("crisis" | "fbs")[] = wantCrisis ? (r.next() < 0.35 ? ["crisis", "fbs"] : ["crisis"]) : ["fbs"];
    const age = r.int(10, 42);

    const [client] = await tx
      .insert(clients)
      .values({
        firstName: r.pick(FIRST_NAMES),
        lastName: r.pick(LAST_NAMES),
        dob: isoDay(addDays(today, -(age * 365 + r.int(0, 364)))),
        uci,
        regionalCenterId: center.id,
        services: clientServices,
        status,
        dischargedAt: status === "discharged" ? isoDay(addDays(today, -r.int(5, 90))) : null,
        language: r.weighted(CLIENT_LANGUAGE_WEIGHTS),
        addressLine: `${r.int(100, 9899)} ${r.pick(STREETS)}`,
        city,
        zip,
        ...r.pick(coordinatorPool.get(center.id)!),
        bcbaId: r.pick(bcbas).id,
      })
      .returning({ id: clients.id });

    for (const svc of clientServices) {
      const vendor = services.find(
        (s) => s.regionalCenterId === center.id && (svc === "crisis" ? /crisis/i : /focus/i).test(s.name),
      );
      if (!vendor) continue;
      // D-177: units for each month, as the Regional Centers write them, with room for the 2 or so visits a week made below.
      const units = vendor.unit === "15min" ? r.pick([64, 76, 88]) : r.pick([16, 18, 20]);
      const start = addDays(today, -r.int(8, 170));
      const end = addDays(start, 182);
      const elapsed = Math.min(1, (today.getTime() - start.getTime()) / (end.getTime() - start.getTime()));
      // 15-minute units are counted whole; hours in quarters.
      const steps = vendor.unit === "15min" ? 1 : 4;
      const round = (x: number) => Math.round(x * steps) / steps;
      const used = round(units * 6 * elapsed * (0.55 + r.next() * 0.4));
      const endsSoon = end.getTime() - today.getTime() < 30 * DAY;
      const number = String(r.int(10_000_000, 99_999_999));
      // D-178: the office approves all of the units, or for one in four a little less. No new draw, so the rest of the seed stays the same.
      const approved = Number(number) % 4 === 0 ? Math.max(1, Math.round(units * 0.8)) : units;

      if (r.next() < 0.45) {
        await tx.insert(authorizations).values({
          clientId: client!.id,
          vendorServiceId: vendor.id,
          number: String(r.int(10_000_000, 99_999_999)),
          startDate: isoDay(addDays(start, -182)),
          endDate: isoDay(addDays(start, -1)),
          unitsAuthorized: units,
          unitsApproved: units,
          unitsUsed: round(units * 6 * (0.7 + r.next() * 0.3)),
          status: "ended",
        });
      }
      await tx.insert(authorizations).values({
        clientId: client!.id,
        vendorServiceId: vendor.id,
        number,
        startDate: isoDay(start),
        endDate: isoDay(end),
        unitsAuthorized: units,
        unitsApproved: approved,
        unitsUsed: used,
        ...(status === "discharged"
          ? { status: "ended" as const }
          : endsSoon && r.next() < 0.5
            ? { status: "renewal_requested" as const, renewalRequestedAt: addDays(today, -r.int(1, 6)) }
            : { status: "active" as const }),
      });
    }
  }
  return clientCount;
}

/**
 * Made-up map points for addresses that have none, standing in for the
 * geocoder. A few addresses get a wider radius, like a rural lot.
 */
/**
 * STAFF-02: an active person with visits or on-call shifts has every required credential on file, so the
 * synthetic data never shows someone seeing clients with nothing on file. Runs every time; it only adds a
 * credential where none of that type exists, so a lapsed or expiring one stays as it is.
 */
async function fillCredentials(tx: Tx, slug: string, today: Date): Promise<number> {
  const r = random(`${slug}:credentials`);
  const missing = await tx.execute<{ staff_id: string; type_id: string; expires: boolean; name: string }>(sql`
    select s.id as staff_id, ct.id as type_id, ct.expires, ct.name
    from app.staff s
    join app.credential_types ct on ct.active and ct.required_for && s.roles
    where s.active
      and (exists (select 1 from app.visits v where v.staff_id = s.id) or exists (select 1 from app.on_call_shifts o where o.staff_id = s.id))
      and not exists (select 1 from app.credentials c where c.staff_id = s.id and c.credential_type_id = ct.id)
    order by s.name, ct.name`);
  if (!missing.length) return 0;
  await tx.insert(credentials).values(
    missing.map((m) => {
      const expires = m.expires ? addDays(today, r.int(60, 700)) : null;
      return {
        staffId: m.staff_id,
        credentialTypeId: m.type_id,
        number: m.expires ? `${m.name.slice(0, 2).toUpperCase()}-${r.int(100000, 999999)}` : null,
        issuedOn: isoDay(expires ? addDays(expires, -365 * 2) : addDays(today, -r.int(30, 600))),
        expiresOn: expires ? isoDay(expires) : null,
      };
    }),
  );
  return missing.length;
}

async function seedAddressPoints(tx: Tx, slug: string): Promise<number> {
  const r = random(`${slug}:address-points`);
  const missing = await tx.select({ id: clients.id }).from(clients).where(and(isNotNull(clients.addressLine), isNull(clients.addressLat)));
  for (const c of missing) {
    await tx
      .update(clients)
      .set({
        addressLat: Number((36.6 + r.next() * 0.3).toFixed(6)),
        addressLng: Number((-119.95 + r.next() * 0.3).toFixed(6)),
        addressRadiusM: r.next() < 0.1 ? 300 : null,
      })
      .where(eq(clients.id, c.id));
  }
  return missing.length;
}

/**
 * Made-up start points and usual commutes for consultants and BCBAs who have
 * none, for the first trip's miles (EXP-01).
 */
async function seedStartPoints(tx: Tx, slug: string): Promise<number> {
  const r = random(`${slug}:start-points`);
  const missing = await tx
    .select({ id: staff.id, roles: staff.roles })
    .from(staff)
    .where(isNull(staff.startLat));
  const field = missing.filter((p) => p.roles.some((role) => role === "consultant" || role === "bcba"));
  for (const p of field) {
    await tx
      .update(staff)
      .set({
        startLat: Number((36.6 + r.next() * 0.3).toFixed(6)),
        startLng: Number((-119.95 + r.next() * 0.3).toFixed(6)),
        commuteMiles: r.pick([0, 0, 3, 5, 8]),
      })
      .where(eq(staff.id, p.id));
  }
  return field.length;
}

/**
 * Seeds the agencies named in `sizes` (the ones loaded from tenants/) that have
 * no clients yet. Returns lines to print. An agency made in the console is
 * never touched: its people set it up themselves.
 *
 * The owner login lists the agencies; each agency's work goes through the app
 * login (appUrl), which always obeys row-level security. On Azure the owner
 * has BYPASSRLS, so under the owner a read inside withTenant would see every
 * agency's rows.
 */
export async function seedDev(ownerUrl: string, appUrl: string, sizes: Record<string, number> = {}, put?: PutFile): Promise<string[]> {
  if (!syntheticDataAllowed(ownerUrl) || !syntheticDataAllowed(appUrl)) {
    throw new Error("The development seed runs only against a local database or tendline_dev");
  }
  const owner = connect(ownerUrl, { max: 1 });
  const app = connect(appUrl, { max: 1 });
  const db = app.db;
  const close = async () => {
    await app.close();
    await owner.close();
  };
  const today = new Date(`${isoDay(new Date())}T00:00:00Z`);
  const lines: string[] = [];
  try {
    for (const t of await owner.db.select().from(tenants)) {
      if (!(t.slug in sizes)) {
        lines.push(`${t.slug}: made in the console, left as is`);
        continue;
      }
      const made = await withTenant(db, { tenantId: t.id }, (tx) => seedTenant(tx, t.slug, sizes[t.slug]!, today));
      lines.push(made ? `${t.slug}: ${made} synthetic clients` : `${t.slug}: already has clients or staff, left as is`);
      const filled = await withTenant(db, { tenantId: t.id }, (tx) => fillCredentials(tx, t.slug, today));
      if (filled) lines.push(`${t.slug}: ${filled} missing credentials put on file`);
      const placed = await withTenant(db, { tenantId: t.id }, (tx) => seedAddressPoints(tx, t.slug));
      if (placed) lines.push(`${t.slug}: map points for ${placed} addresses`);
      const starts = await withTenant(db, { tenantId: t.id }, (tx) => seedStartPoints(tx, t.slug));
      if (starts) lines.push(`${t.slug}: start points for ${starts} consultants and BCBAs`);
      const booked = await withTenant(db, { tenantId: t.id }, (tx) => seedVisits(tx, t.slug));
      lines.push(booked ? `${t.slug}: ${booked} synthetic visits and a card per client` : `${t.slug}: already has visits, left as is`);
      const places = await withTenant(db, { tenantId: t.id }, (tx) => seedFacilities(tx, t.slug));
      lines.push(places ? `${t.slug}: ${places} facilities` : `${t.slug}: already has facilities, left as is`);
      const sessions = await withTenant(db, { tenantId: t.id }, (tx) => seedFacilitySessions(tx, t.slug));
      lines.push(sessions ? `${t.slug}: ${sessions} facility sessions` : `${t.slug}: already has facility sessions, left as is`);
      const decided = await withTenant(db, { tenantId: t.id }, (tx) => seedApprovals(tx, t.slug));
      lines.push(decided ? `${t.slug}: ${decided} approval decisions` : `${t.slug}: already has approvals, left as is`);
      const written = await withTenant(db, { tenantId: t.id }, (tx) => seedPlans(tx, t.slug));
      lines.push(written ? `${t.slug}: ${written} plan versions` : `${t.slug}: already has plans, or no plan templates; left as is`);
      const scheduled = await withTenant(db, { tenantId: t.id }, (tx) => seedReportDeadlines(tx, t.slug));
      lines.push(scheduled ? `${t.slug}: ${scheduled} report schedules` : `${t.slug}: already has report schedules, or no report templates; left as is`);
      const aims = await withTenant(db, { tenantId: t.id }, (tx) => seedGoals(tx, t.slug));
      lines.push(aims ? `${t.slug}: ${aims} goals with visit data` : `${t.slug}: already has goals, left as is`);
      const supervised = await withTenant(db, { tenantId: t.id }, (tx) => seedSupervision(tx, t.slug));
      lines.push(supervised ? `${t.slug}: ${supervised} supervisions` : `${t.slug}: already has supervision, or no one with a supervisor; left as is`);
      const notes = await withTenant(db, { tenantId: t.id }, (tx) => seedNotes(tx, t.slug));
      lines.push(notes ? `${t.slug}: ${notes} clinical notes` : `${t.slug}: already has clinical notes, or no note templates; left as is`);
      const crisis = await withTenant(db, { tenantId: t.id }, (tx) => seedCrisis(tx, t.slug));
      lines.push(crisis.shifts ? `${t.slug}: ${crisis.shifts} on-call shifts and ${crisis.calls} crisis calls` : `${t.slug}: already has an on-call roster, left as is`);
      const toDo = await withTenant(db, { tenantId: t.id }, (tx) => seedTasks(tx, t.slug));
      lines.push(toDo ? `${t.slug}: ${toDo} tasks` : `${t.slug}: already has tasks, left as is`);
      const asked = await withTenant(db, { tenantId: t.id }, (tx) => seedQuestions(tx, t.slug));
      lines.push(asked ? `${t.slug}: ${asked} questions to the office` : `${t.slug}: already has questions, left as is`);
      const wrote = await withTenant(db, { tenantId: t.id }, (tx) => seedWebsiteMessages(tx));
      lines.push(wrote ? `${t.slug}: ${wrote} messages from the website` : `${t.slug}: already has messages from the website, or no office staff; left as is`);
      const reported = await withTenant(db, { tenantId: t.id }, (tx) => seedIncidents(tx, t.slug));
      lines.push(reported ? `${t.slug}: ${reported} incidents` : `${t.slug}: already has incidents, left as is`);
      const said = await withTenant(db, { tenantId: t.id }, (tx) => seedMessages(tx, t.slug));
      lines.push(said ? `${t.slug}: ${said} team messages` : `${t.slug}: already has team messages, or too few staff; left as is`);
      const people = await withTenant(db, { tenantId: t.id }, (tx) => seedPeople(tx, t.slug));
      lines.push(people ? `${t.slug}: ${people} team members and contacts` : `${t.slug}: already has client teams, left as is`);
      const diagnosed = await withTenant(db, { tenantId: t.id }, (tx) => seedDiagnoses(tx, t.slug));
      lines.push(diagnosed ? `${t.slug}: ${diagnosed} diagnoses` : `${t.slug}: already has diagnoses, or no clients; left as is`);
      if (put) {
        const files = await withTenant(db, { tenantId: t.id }, (tx) => seedDocuments(tx, t.slug, t.id, put));
        lines.push(files ? `${t.slug}: ${files} documents in storage` : `${t.slug}: already has documents, left as is`);
        // STAFF-05: files on staff records.
        const staffFiles = await withTenant(db, { tenantId: t.id }, (tx) => seedStaffFiles(tx, t.slug, t.id, put));
        if (staffFiles) lines.push(`${t.slug}: ${staffFiles} files on staff records`);
      } else lines.push(`${t.slug}: no storage set, so no documents`);
      // STAFF-06: the agency's onboarding and offboarding steps, with a few lists part done.
      const steps = await withTenant(db, { tenantId: t.id }, (tx) => seedChecklists(tx, t.slug));
      if (steps) lines.push(`${t.slug}: ${steps} onboarding and offboarding steps given`);
      // CONTENT-09: office events on the company calendar.
      const events = await withTenant(db, { tenantId: t.id }, (tx) => seedCalendar(tx));
      if (events) lines.push(`${t.slug}: ${events} events on the company calendar`);
      // CAL-01, CAL-02: calendar sync on, with two people on the test calendar.
      await switchOnCalendarSync(owner.db, t.id);
      const calendars = await withTenant(db, { tenantId: t.id }, (tx) => seedCalendarSync(tx, t.slug));
      if (calendars) lines.push(`${t.slug}: ${calendars} people connected to the test calendar`);
      if (put) {
        // The synthetic courses go through the same loader an agency's course does.
        for (const key of DEV_COURSES) {
          if (await withTenant(db, { tenantId: t.id }, (tx) => changedOnScreens(tx, key))) continue;
          const course = await withTenant(db, { tenantId: t.id }, (tx) => loadCourse(tx, t.id, key, fileURLToPath(new URL(`./courses/${key}/`, import.meta.url)), put));
          lines.push(`${t.slug}: course "${key}" with ${course.lessons} lessons`);
        }
        const given = await withTenant(db, { tenantId: t.id }, (tx) => seedStaffTraining(tx));
        if (given) lines.push(`${t.slug}: ${given} courses given to staff for My training`);
      }
      const drafted = await withTenant(db, { tenantId: t.id }, (tx) => seedCourseDraft(tx, t.id));
      if (drafted) lines.push(`${t.slug}: a course being written`);
      const referred = await withTenant(db, { tenantId: t.id }, (tx) => seedReferrals(tx, t.slug));
      lines.push(referred ? `${t.slug}: ${referred} referrals` : `${t.slug}: already has referrals, left as is`);
      const billed = await withTenant(db, { tenantId: t.id }, (tx) => seedBilling(tx));
      // Units used come from approved visits, the same source the worksheet counts against the limit.
      await withTenant(db, { tenantId: t.id }, (tx) =>
        tx.execute(sql`update app.authorizations a set units_used = coalesce((select sum(v.units) from app.visits v where v.authorization_id = a.id and v.status = 'approved'), 0)`),
      );
      lines.push(billed ? `${t.slug}: ${billed} invoices entered in eBilling` : `${t.slug}: already has invoices, or nothing to bill; left as is`);
      const targets = await withTenant(db, { tenantId: t.id }, (tx) => seedTargets(tx, t.slug));
      lines.push(targets ? `${t.slug}: ${targets} hour targets` : `${t.slug}: already has hour targets, left as is`);
      const day = await withTenant(db, { tenantId: t.id }, (tx) => seedFieldDay(tx, t.slug));
      if (day) lines.push(`${t.slug}: ${day} sessions and visits for ${FIELD_LOGIN}'s day`);
      // PLAT-08: the page review consultant gets facility sessions too, without a visit under way.
      const review = await withTenant(db, { tenantId: t.id }, (tx) => seedFieldDay(tx, t.slug, REVIEW_LOGIN, { visitNow: false, place: 2 }));
      if (review) lines.push(`${t.slug}: ${review} facility sessions for ${REVIEW_LOGIN}`);
      // Every run: puts visits an earlier seed left wrong right, so dev agrees without a wipe.
      const repaired = await withTenant(db, { tenantId: t.id }, (tx) => repairVisits(tx, t.slug));
      if (repaired) lines.push(`${t.slug}: ${repaired} synthetic visits and notes put right`);
      // D-177: authorizations seeded with a total for their dates get units for each month.
      const monthly = await withTenant(owner.db, { tenantId: t.id }, (tx) => repairMonthlyUnits(tx, t.slug));
      if (monthly) lines.push(`${t.slug}: ${monthly} authorizations given units for each month`);
      // D-179: services community partners pay for, with an authorization on each.
      const partnerServices = await withTenant(db, { tenantId: t.id }, (tx) => seedPartnerServices(tx, t.slug));
      if (partnerServices) lines.push(`${t.slug}: ${partnerServices} community partner services with an authorization each`);
      // SCHED-01, SCHED-03, SCHED-04: hours, client times and one repeating booking.
      const hoursSet = await withTenant(db, { tenantId: t.id }, (tx) => seedSchedules(tx, t.slug));
      lines.push(hoursSet ? `${t.slug}: ${hoursSet} hours, client times and series visits` : `${t.slug}: already has hours, left as is`);
      // D-127: the hours a day program is open.
      const open = await withTenant(db, { tenantId: t.id }, (tx) => seedFacilityHours(tx));
      if (open) lines.push(`${t.slug}: ${open} facility opening hours`);
      // TIME-01 to TIME-03: time outside visits, some approved, some waiting.
      const logged = await withTenant(db, { tenantId: t.id }, (tx) => seedTime(tx, t.slug));
      lines.push(logged ? `${t.slug}: ${logged} entries of time outside visits` : `${t.slug}: already has time outside visits, left as is`);
      // PTO-01 to PTO-04: time off asked for, approved, declined.
      const off = await withTenant(db, { tenantId: t.id }, (tx) => seedTimeOff(tx, t.slug));
      lines.push(off ? `${t.slug}: ${off} requests for time off` : `${t.slug}: already has time off, left as is`);
      const privatePay = await withTenant(db, { tenantId: t.id }, (tx) => seedPrivatePay(tx));
      lines.push(privatePay ? `${t.slug}: ${privatePay} private-pay customers and invoices` : `${t.slug}: already has private-pay customers, left as is`);
      // VISIT-31: a supervisor service with its own code, so the month's usage has supervisors in it.
      const overseen = await withTenant(db, { tenantId: t.id }, (tx) => seedSupervisorVisits(tx, t.slug));
      if (overseen) lines.push(`${t.slug}: ${overseen} visits by supervisors this month`);
      // EXP-01 PAY-01: every seed, done visits get a made-up trip if they have none, and exported lines the miles of those trips.
      const trips = await withTenant(db, { tenantId: t.id }, (tx) => fillTrips(tx));
      if (trips) lines.push(`${t.slug}: made-up trips for ${trips} done visits`);
      const paid = await withTenant(db, { tenantId: t.id }, (tx) => seedPayroll(tx));
      lines.push(paid ? `${t.slug}: 3 pay periods, 2 exported with ${paid} lines` : `${t.slug}: already has pay periods, left as is`);
      const paidMiles = await withTenant(owner.db, { tenantId: t.id }, (tx) => fillPaidMiles(tx));
      if (paidMiles) lines.push(`${t.slug}: miles put on ${paidMiles} exported pay lines`);
      const portal = await withTenant(db, { tenantId: t.id }, (tx) => seedPortal(tx, t.slug));
      if (portal) lines.push(`${t.slug}: ${portal} plans and contacts for the portal logins`);
      const familyGoals = await withTenant(db, { tenantId: t.id }, (tx) => seedFamilyGoals(tx, t.slug, PORTAL_FAMILY_EMAIL));
      if (familyGoals) lines.push(`${t.slug}: ${familyGoals} goals for the portal's family login`);
      // GOAL-06: enough visits for that family's charts to show a trend, each with a trip like any other done visit.
      const charted = await withTenant(db, { tenantId: t.id }, (tx) => fillFamilyCharts(tx, t.slug, PORTAL_FAMILY_EMAIL));
      if (charted) {
        await withTenant(db, { tenantId: t.id }, (tx) => fillTrips(tx));
        lines.push(`${t.slug}: ${charted} more visits on the family login's goal charts`);
      }
      const audited = await withTenant(db, { tenantId: t.id }, (tx) => seedAudit(tx, t.slug));
      lines.push(audited ? `${t.slug}: ${audited} audit entries` : `${t.slug}: already has audit entries, left as is`);
      const news = await withTenant(db, { tenantId: t.id }, (tx) => seedContent(tx));
      if (news.made) {
        const people = await withTenant(db, { tenantId: t.id }, (tx) => tx.select({ id: staff.id }).from(staff).where(eq(staff.active, true)));
        const pick = random(`${t.slug}:content`);
        const items = news.live.map((id) => ({ id, confirm: news.confirm.includes(id) }));
        let reads = 0;
        for (const p of people) reads += await withTenant(db, { tenantId: t.id, userId: p.id }, (tx) => seedReads(tx, p.id, items, () => pick.next()));
        lines.push(`${t.slug}: ${news.made} news and library items, ${reads} reads`);
      } else lines.push(`${t.slug}: already has news and library items, left as is`);
      // Every run: the facility guides came later, so an agency seeded before them gets them too.
      const guides = await withTenant(db, { tenantId: t.id }, (tx) => seedFacilityGuides(tx));
      if (guides) lines.push(`${t.slug}: ${guides} guides for facility staff`);
      const reworded = await withTenant(db, { tenantId: t.id }, (tx) => refreshFacilityGuides(tx));
      if (reworded) lines.push(`${t.slug}: ${reworded} guides for facility staff given their current words`);
      // Made-up agency details for the General settings page; a detail already set is kept.
      await withTenant(db, { tenantId: t.id }, (tx) =>
        tx.execute(sql`insert into app.agency_settings (legal_name, main_phone, referral_email, mailing_address)
          values (${`${t.name}, Inc.`}, '(559) 555-0130', ${`intake@${t.slug}.example.test`}, '100 Example Way, Fresno, CA 93721')
          on conflict (tenant_id) do update set
            legal_name = coalesce(agency_settings.legal_name, excluded.legal_name),
            main_phone = coalesce(agency_settings.main_phone, excluded.main_phone),
            referral_email = coalesce(agency_settings.referral_email, excluded.referral_email),
            mailing_address = coalesce(agency_settings.mailing_address, excluded.mailing_address)`),
      );
      // Made-up contact lines for the sign-in help, the emails and the printed card. The files under
      // tenants/ keep their placeholders, because they also load in staging and production; here, in
      // dev only, a placeholder becomes a made-up 555 number. A crisis line is never the office line.
      await owner.db.execute(sql`update platform.tenant_branding set
          support_phone = case when support_phone is null or support_phone like '(000)%' then '(559) 555-0142' else support_phone end,
          support_email = case when support_email is null or support_email like '%example.invalid' then ${`office@${t.slug}.example.org`} else support_email end,
          crisis_line_number = case
            when crisis_line_number is null or crisis_line_number like '(000)%' or crisis_line_number = support_phone
              or (support_phone like '(000)%' and crisis_line_number = '(559) 555-0142') then '(559) 555-0199'
            else crisis_line_number end,
          updated_at = now()
        where tenant_id = ${t.id}`);
      // TEN-11: made-up month-end storage for the months before this one, after the documents are stored.
      const sized = await withTenant(db, { tenantId: t.id }, (tx) => seedStorage(tx, t.slug));
      if (sized) lines.push(`${t.slug}: storage sizes for the ${sized} months before this one`);
      // Made-up mileage rates: one in effect this year, one that starts next year.
      await withTenant(db, { tenantId: t.id }, (tx) =>
        tx.execute(sql`insert into app.mileage_rates (rate_mills, effective_from)
          select * from (values (700, date_trunc('year', current_date)::date), (725, (date_trunc('year', current_date) + interval '1 year')::date)) v
          where not exists (select 1 from app.mileage_rates)`),
      );
      // PLAT-10: the agency's own testers, last, so the rest of the seed is the same without them. Their
      // consultants get credentials, start points and a facility session each day, like everyone else.
      for (const line of await withTenant(db, { tenantId: t.id }, (tx) => seedTesters(tx, t.slug))) lines.push(`${t.slug}: ${line}`);
      // VISIT-18: who the office assigned to a Regional Center or community partner.
      for (const line of await withTenant(db, { tenantId: t.id }, (tx) => seedPlaces(tx, t.slug))) lines.push(`${t.slug}: ${line}`);
      for (const parent of TESTER_PARENTS) {
        const theirs = await withTenant(db, { tenantId: t.id }, (tx) => seedFamilyGoals(tx, t.slug, parent.email));
        if (theirs) lines.push(`${t.slug}: ${theirs} goals for ${parent.name}'s client`);
      }
      await withTenant(db, { tenantId: t.id }, (tx) => fillCredentials(tx, t.slug, today));
      await withTenant(db, { tenantId: t.id }, (tx) => seedStartPoints(tx, t.slug));
      for (const [k, p] of TESTER_STAFF.filter((x) => x.roles.includes("consultant")).entries()) {
        await withTenant(db, { tenantId: t.id }, (tx) => seedFieldDay(tx, t.slug, p.name, { visitNow: false, fullDay: true, place: 3 + k }));
      }
    }
  } finally {
    await close();
  }
  return lines;
}
