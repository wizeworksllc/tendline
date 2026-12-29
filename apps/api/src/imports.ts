// PLAT-13 (D-73, D-110): bringing an agency's existing clients, client contacts,
// staff, authorizations and private-pay customers in from a CSV, so moving off spreadsheets needs no
// retyping. Every row is checked by the same rules as the screens that add one
// and shown with its problems first; saving puts in every row or none, in one
// transaction. The file is read in memory and never kept. Each import is
// audited, and so is each record it adds or changes.
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { auditEvents, authorizations, clientContacts, clients, customers, facilities, importMatches, regionalCenters, staff, vendorServices, withTenant, type Db, type Tx } from "@tendline/db";
import {
  IMPORT_COLUMNS,
  IMPORT_KINDS,
  IMPORT_MAX_BYTES,
  IMPORT_MAX_ROWS,
  IMPORT_REQUIRED,
  PRIVATE_PAY_SERVICES,
  PRIVATE_PAY_USUAL_UNIT,
  suggestImportMatches,
  type ImportColumn,
  type ImportColumns,
  type ImportKind,
  type ImportMap,
  type ImportPreview,
  type ImportResult,
  type ImportRow,
} from "@tendline/contracts";
import type { GeocodingAdapter } from "@tendline/adapter-geocoding";
import { audit, changedFields } from "./audit.ts";
import { issueCard, type CardPlaceOf } from "./cards.ts";
import { giveChecklist } from "./checklists.ts";
import { type Env, fail, zoneOf } from "./http.ts";
import { Invalid, parseAuthorization, parseClient, parseContact, parseNewCustomer, parseStaff } from "./parse.ts";
import { addCustomer } from "./private-pay.ts";

/**
 * A CSV file as rows of cells (RFC 4180): commas, quoted cells with "" for a
 * quote, line breaks inside quotes, CRLF or LF. A byte-order mark is dropped.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  // Rows with nothing in them (a trailing line, a spacer) are not rows.
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/** "First Name" and "first_name" are the same column. */
const columnName = (h: string) => h.trim().toLowerCase().replace(/[\s-]+/g, "_");
const list = (v: string) => v.split(";").map((x) => x.trim().toLowerCase()).filter(Boolean);
const lower = (v: string) => v.trim().toLowerCase();

type Cells = Record<string, string>;
/** What saving one row does, worked out while checking it. */
type Save = (tx: Tx) => Promise<void>;

interface Ctx {
  c: Context<Env>;
  geocoding: GeocodingAdapter;
  cardPrefix: string | null;
}

/** The file's own column names as written in its first row, and the problems a name can have. */
function namesOf(table: string[][]): { names: string[]; problems: string[] } {
  const problems: string[] = [];
  const names = (table[0] ?? []).map((h) => h.trim());
  if (!table.length) problems.push("The file is empty. Its first row must name the columns");
  const seen = new Set<string>();
  for (const h of names) {
    if (h && seen.has(h)) problems.push(`Column "${h}" is in the file twice. Give each column its own name`);
    seen.add(h);
  }
  return { names, problems };
}

/**
 * D-176: the Tendline column each of the file's columns goes into ("" for none), by the person's matches.
 * Every column of the file needs a match, a Tendline column takes one file column at most, and a required
 * one needs a column.
 */
function mapped(kind: ImportKind, names: string[], map: ImportMap, problems: string[]): string[] {
  const columns: readonly string[] = IMPORT_COLUMNS[kind];
  const header: string[] = names.map((h) => {
    if (!h) return "";
    if (!Object.hasOwn(map, h)) {
      problems.push(`Column "${h}" has no match. Choose where it goes, or Do not import`);
      return "";
    }
    const col = map[h];
    if (col === null) return "";
    if (typeof col !== "string" || !columns.includes(col)) {
      problems.push(`Column "${h}" goes into "${String(col)}", which is not one Tendline takes for ${kind}`);
      return "";
    }
    return col;
  });
  const into = new Set<string>();
  for (const col of header) {
    if (col && into.has(col)) problems.push(`Two columns go into "${col}". Choose one`);
    into.add(col);
  }
  for (const col of IMPORT_REQUIRED[kind] as readonly string[]) if (names.length && !header.includes(col)) problems.push(`Nothing goes into "${col}", which every row needs`);
  return header;
}

/** The file read and checked. Saving runs `save` for every row, only when nothing has a problem. */
async function check(tx: Tx, kind: ImportKind, text: string, ctx: Ctx, map: ImportMap | null): Promise<{ preview: ImportPreview; saves: Save[] }> {
  const columns: readonly string[] = IMPORT_COLUMNS[kind];
  const required: readonly string[] = IMPORT_REQUIRED[kind];
  const table = parseCsv(text);
  const fileProblems: string[] = [];
  let header: string[];
  if (map) {
    const { names, problems } = namesOf(table);
    fileProblems.push(...problems);
    header = mapped(kind, names, map, fileProblems);
  } else {
    // No matches sent: the file uses the template's names, as before D-176.
    header = (table[0] ?? []).map(columnName);
    if (!table.length) fileProblems.push("The file is empty. Start from the template, which has the column names in its first row");
    for (const h of header) if (h && !columns.includes(h)) fileProblems.push(`Column "${h}" is not one Tendline takes for ${kind}. Use the template's column names`);
    for (const col of required) if (table.length && !header.includes(col)) fileProblems.push(`The file has no "${col}" column, which every row needs`);
    const seen = new Set<string>();
    for (const h of header) {
      if (h && seen.has(h)) fileProblems.push(`Column "${h}" is in the file twice`);
      seen.add(h);
    }
  }
  const body = table.slice(1);
  if (body.length > IMPORT_MAX_ROWS) fileProblems.push(`The file has ${body.length} rows. Import at most ${IMPORT_MAX_ROWS} at a time`);
  if (fileProblems.length) return { preview: { kind, columns: [...columns], rows: [], fileProblems, withProblems: 0 }, saves: [] };

  const records: Cells[] = body.map((cells) => Object.fromEntries(columns.map((col) => [col, (cells[header.indexOf(col)] ?? "").trim()])));
  const checker = CHECKERS[kind];
  const checked = await checker(tx, records, ctx);
  const rows = checked.map((r, i) => ({ ...r.row, line: i + 2, cells: columns.map((col) => records[i]![col]!) }));
  for (const [i, r] of rows.entries()) {
    const missing = required.filter((col) => !records[i]![col]);
    if (missing.length) r.problems.unshift(...missing.map((col) => `"${col}" is empty`));
  }
  const withProblems = rows.filter((r) => r.problems.length).length;
  return { preview: { kind, columns: [...columns], rows, fileProblems, withProblems }, saves: checked.map((r) => r.save).filter((s): s is Save => s !== null) };
}

/** Runs a parse function, turning its refusal into the row's problem. */
function tried<T>(problems: string[], fn: () => T): T | null {
  try {
    return fn();
  } catch (e) {
    if (e instanceof Invalid) {
      problems.push(e.message);
      return null;
    }
    throw e;
  }
}

/** Dollars as a spreadsheet writes them ("95", "$1,250.00") in cents, or null. */
function centsOf(typed: string): number | null {
  const plain = typed.replace(/[$,\s]/g, "");
  return /^\d{1,6}(\.\d{1,2})?$/.test(plain) ? Math.round(Number(plain) * 100) : null;
}

/** A value seen on an earlier line of the same file. */
function repeats(): (value: string, problems: string[], what: string) => void {
  const first = new Map<string, number>();
  let line = 1;
  return (value, problems, what) => {
    line++;
    if (!value) return;
    const at = first.get(value);
    if (at) problems.push(`${what} ${value} is on line ${at} too`);
    else first.set(value, line);
  };
}

/** One row checked: what it does, its problems, and how to save it. */
interface Out {
  row: Pick<ImportRow, "action" | "problems">;
  save: Save | null;
}
type Checker = (tx: Tx, records: Cells[], ctx: Ctx) => Promise<Out[]>;

const CHECKERS: Record<ImportKind, Checker> = {
  // A new client per row. A client already in Tendline (by UCI) is not changed.
  async clients(tx, records, { c, geocoding, cardPrefix }) {
    const centers = await tx.select({ id: regionalCenters.id, name: regionalCenters.name, shortName: regionalCenters.shortName }).from(regionalCenters).where(eq(regionalCenters.active, true));
    const center = (v: string) => centers.find((rc) => lower(rc.name) === lower(v) || (rc.shortName && lower(rc.shortName) === lower(v)))?.id ?? null;
    const ucis = records.map((r) => r.uci!).filter(Boolean);
    const taken = new Set(ucis.length ? (await tx.select({ uci: clients.uci }).from(clients).where(inArray(clients.uci, ucis))).map((r) => r.uci) : []);
    const again = repeats();
    return records.map((r) => {
      const problems: string[] = [];
      again(r.uci!, problems, "UCI");
      if (r.uci && taken.has(r.uci)) problems.push(`An individual with UCI ${r.uci} is already in Tendline`);
      const rc = r.regional_center ? center(r.regional_center) : null;
      if (r.regional_center && !rc) problems.push(`No Regional Center named "${r.regional_center}". Use a name or short name from the Regional Centers page`);
      const body: Record<string, unknown> = {
        firstName: r.first_name,
        lastName: r.last_name,
        dob: r.date_of_birth,
        regionalCenterId: rc ?? "",
        services: list(r.services!),
      };
      const optional: [string, string][] = [
        ["preferredName", r.preferred_name!], ["uci", r.uci!], ["language", lower(r.language!)], ["status", lower(r.status!)],
        ["addressLine", r.address!], ["city", r.city!], ["zip", r.zip!],
        ["coordinatorName", r.coordinator_name!], ["coordinatorEmail", r.coordinator_email!], ["coordinatorPhone", r.coordinator_phone!],
      ];
      for (const [k, v] of optional) if (v) body[k] = v;
      const input = rc && r.first_name && r.last_name && r.date_of_birth && r.services ? tried(problems, () => parseClient(body, true)) : null;
      const save: Save | null =
        input && !problems.length
          ? async (tx) => {
              const p = input.addressLine && (input.city || input.zip) ? await geocoding.locate({ line: input.addressLine, city: input.city ?? "", zip: input.zip ?? "" }) : null;
              const [row] = await tx
                .insert(clients)
                .values({ ...input, firstName: input.firstName!, lastName: input.lastName!, dob: input.dob!, regionalCenterId: input.regionalCenterId!, addressLat: p?.lat ?? null, addressLng: p?.lng ?? null, createdBy: c.var.userId })
                .returning({ id: clients.id });
              await tx.insert(auditEvents).values(audit(c, "create", "client", row!.id, row!.id, { imported: true }));
              // CLIENT-04: every client starts with a card, as when added by hand.
              if (cardPrefix && input.status !== "discharged") {
                const card = await issueCard(tx, row!.id, cardPrefix, c.var.userId);
                await tx.insert(auditEvents).values(audit(c, "create", "card", card.id, row!.id, { card: card.shortCode }));
              }
            }
          : null;
      return { row: { action: "add" as const, problems }, save };
    });
  },

  // A new contact on a client found by UCI.
  async contacts(tx, records, { c }) {
    const ucis = records.map((r) => r.client_uci!).filter(Boolean);
    const found = new Map(ucis.length ? (await tx.select({ id: clients.id, uci: clients.uci }).from(clients).where(inArray(clients.uci, ucis))).map((r) => [r.uci!, r.id]) : []);
    return records.map((r) => {
      const problems: string[] = [];
      const clientId = r.client_uci ? found.get(r.client_uci) ?? null : null;
      if (r.client_uci && !clientId) problems.push(`No individual with UCI ${r.client_uci}. Import the individuals first`);
      const body: Record<string, unknown> = {
        name: r.name,
        relationship: lower(r.relationship!),
        detail: r.who_they_are,
        phone: r.phone || null,
        email: r.email || null,
        contactBy: list(r.contact_by!),
        releaseExpiresOn: r.release_ends || null,
      };
      if (r.language) body.language = lower(r.language);
      const input = r.name && r.relationship && r.contact_by ? tried(problems, () => parseContact(body)) : null;
      const save: Save | null =
        input && clientId && !problems.length
          ? async (tx) => {
              const [row] = await tx.insert(clientContacts).values({ ...input, clientId, createdBy: c.var.userId, updatedBy: c.var.userId }).returning({ id: clientContacts.id });
              await tx.insert(auditEvents).values(audit(c, "create", "contact", row!.id, clientId, { relationship: input.relationship, imported: true }));
            }
          : null;
      return { row: { action: "add" as const, problems }, save };
    });
  },

  // D-73: a person already in Tendline (by email) is updated, never their roles; anyone else is added.
  async staff(tx, records, { c }) {
    const emails = records.map((r) => lower(r.email!)).filter(Boolean);
    const existing = new Map(emails.length ? (await tx.select().from(staff).where(inArray(sql`lower(${staff.email})`, emails))).map((p) => [p.email.toLowerCase(), p]) : []);
    const payrollIds = records.map((r) => r.payroll_id!).filter(Boolean);
    const payrollOwners = new Map(payrollIds.length ? (await tx.select({ id: staff.id, name: staff.name, payrollId: staff.payrollId }).from(staff).where(inArray(staff.payrollId, payrollIds))).map((p) => [p.payrollId!, p]) : []);
    const againEmail = repeats();
    const againPayroll = repeats();
    return records.map((r) => {
      const problems: string[] = [];
      const email = lower(r.email!);
      againEmail(email, problems, "Email");
      againPayroll(r.payroll_id!, problems, "Payroll ID");
      const person = existing.get(email) ?? null;
      const holder = r.payroll_id ? payrollOwners.get(r.payroll_id) : undefined;
      if (holder && holder.id !== person?.id) problems.push(`${holder.name} already has payroll ID ${r.payroll_id}. Each person needs their own`);
      const body: Record<string, unknown> = { name: r.name, title: r.job_title };
      const optional: [string, unknown][] = [
        ["phone", r.phone], ["region", r.region], ["startDate", r.start_date], ["payrollId", r.payroll_id],
        ["languages", r.languages ? list(r.languages) : ""],
      ];
      for (const [k, v] of optional) if (v) body[k] = v;
      if (!person) {
        body.email = email;
        body.roles = list(r.roles!);
        if (!r.roles) problems.push(`"roles" is empty. Someone new needs at least one role`);
        if (list(r.roles!).includes("owner") && !c.var.roles.includes("owner")) problems.push("Only an Owner can add an Owner");
      }
      const input = r.name && r.job_title && email ? tried(problems, () => parseStaff(body, !person)) : null;
      if (person && !person.active) problems.push(`${person.name} is inactive. Make them active on their staff record first`);
      let save: Save | null = null;
      if (input && !problems.length) {
        save = person
          ? async (tx) => {
              const fields = changedFields(person, input);
              if (!fields.length) return;
              await tx.update(staff).set({ ...input, updatedAt: new Date(), updatedBy: c.var.userId }).where(eq(staff.id, person.id));
              await tx.insert(auditEvents).values(audit(c, "update", "staff", person.id, null, { fields, imported: true }));
            }
          : async (tx) => {
              const [row] = await tx
                .insert(staff)
                .values({ ...input, name: input.name!, email: input.email!, roles: input.roles!, title: input.title!, createdBy: c.var.userId })
                .returning({ id: staff.id });
              await tx.insert(auditEvents).values(audit(c, "create", "staff", row!.id, null, { imported: true }));
              // STAFF-06: a new staff member starts with the onboarding steps, as when added by hand.
              const steps = await giveChecklist(tx, row!.id, "onboarding", c.var.userId);
              if (steps) await tx.insert(auditEvents).values(audit(c, "create", "checklist", null, null, { staffId: row!.id, list: "onboarding", count: steps }));
            };
      }
      return { row: { action: person ? ("update" as const) : ("add" as const), problems }, save };
    });
  },

  // A new authorization on a client found by UCI, for a service vendored with the client's Regional Center.
  async authorizations(tx, records, { c }) {
    const ucis = records.map((r) => r.client_uci!).filter(Boolean);
    const found = new Map(
      ucis.length ? (await tx.select({ id: clients.id, uci: clients.uci, rc: clients.regionalCenterId }).from(clients).where(inArray(clients.uci, ucis))).map((r) => [r.uci!, r]) : [],
    );
    const services = await tx.select().from(vendorServices).where(eq(vendorServices.active, true));
    const held = ucis.length
      ? await tx
          .select({ clientId: authorizations.clientId, number: authorizations.number })
          .from(authorizations)
          .where(inArray(authorizations.clientId, [...found.values()].map((x) => x.id).concat("00000000-0000-0000-0000-000000000000")))
      : [];
    const again = repeats();
    return records.map((r) => {
      const problems: string[] = [];
      again(r.client_uci && r.authorization_number ? `${r.client_uci} ${r.authorization_number}` : "", problems, "Individual and authorization");
      const client = r.client_uci ? found.get(r.client_uci) ?? null : null;
      if (r.client_uci && !client) problems.push(`No individual with UCI ${r.client_uci}. Import the individuals first`);
      let serviceId: string | null = null;
      if (client && r.service_code) {
        const code = lower(r.service_code);
        const matches = services.filter((s) => s.regionalCenterId === client.rc && (lower(s.serviceCode) === code || (s.subCode && lower(`${s.serviceCode}-${s.subCode}`) === code)));
        if (!matches.length) problems.push(`No service with code ${r.service_code} at this individual's Regional Center. See the Regional Centers page`);
        else if (matches.length > 1) problems.push(`More than one service has code ${r.service_code} at this individual's Regional Center. Add the sub-code, as ${r.service_code}-<sub-code>`);
        else serviceId = matches[0]!.id;
      }
      if (client && held.some((h) => h.clientId === client.id && lower(h.number) === lower(r.authorization_number!))) {
        problems.push(`Authorization ${r.authorization_number} is already on this individual`);
      }
      const units = r.units ? Number(r.units.replace(/,/g, "")) : NaN;
      const input =
        serviceId && r.start_date && r.end_date && r.authorization_number && r.units
          ? tried(problems, () => parseAuthorization({ vendorServiceId: serviceId, number: r.authorization_number, startDate: r.start_date, endDate: r.end_date, unitsAuthorized: units }))
          : null;
      const save: Save | null =
        input && client && !problems.length
          ? async (tx) => {
              const [row] = await tx.insert(authorizations).values({ ...input, clientId: client.id, createdBy: c.var.userId }).returning({ id: authorizations.id });
              await tx.insert(auditEvents).values(audit(c, "create", "authorization", row!.id, client.id, { imported: true }));
            }
          : null;
      return { row: { action: "add" as const, problems }, save };
    });
  },

  // D-110: a new customer per row, with its first rates. One already there (by name) is not changed.
  // A place on Community partners with the same name and no customer is billed to it, as in Add customer.
  async customers(tx, records, { c }) {
    const names = records.map((r) => lower(r.customer_name!)).filter(Boolean);
    const taken = new Set(names.length ? (await tx.select({ name: customers.name }).from(customers).where(inArray(sql`lower(${customers.name})`, names))).map((x) => lower(x.name)) : []);
    const places = new Map(
      names.length
        ? (await tx.select({ id: facilities.id, name: facilities.name }).from(facilities).where(and(inArray(sql`lower(${facilities.name})`, names), eq(facilities.active, true), isNull(facilities.customerId)))).map((p) => [lower(p.name), p.id])
        : [],
    );
    const again = repeats();
    return records.map((r) => {
      const problems: string[] = [];
      const name = lower(r.customer_name!);
      again(name, problems, "Customer");
      if (taken.has(name)) problems.push(`${r.customer_name} is already a customer in Tendline`);
      const rates = PRIVATE_PAY_SERVICES.flatMap((service) => {
        const typed = r[`${service}_rate`]!;
        const unit = lower(r[`${service}_billed_by`]!) || PRIVATE_PAY_USUAL_UNIT[service];
        if (!typed) return [];
        const cents = centsOf(typed);
        if (cents === null) problems.push(`"${service}_rate" must be dollars, for example 95.00`);
        return cents === null ? [] : [{ service, unit, rateCents: cents }];
      });
      const body: Record<string, unknown> = { name: r.customer_name, rates };
      const optional: [string, unknown][] = [
        ["contactName", r.contact], ["email", r.invoice_email], ["phone", r.phone], ["addressLine", r.address], ["city", r.city], ["state", r.state], ["zip", r.zip],
        ["termsDays", r.days_to_pay ? Number(r.days_to_pay) : ""], ["facilityId", places.get(name)],
      ];
      for (const [k, v] of optional) if (v !== "" && v !== undefined) body[k] = v;
      const input = name ? tried(problems, () => parseNewCustomer(body)) : null;
      const save: Save | null = input && !problems.length ? async (tx) => void (await addCustomer(tx, c, input, { imported: true })) : null;
      return { row: { action: "add" as const, problems }, save };
    });
  },
};

/** D-176: the file's matches added to the kind's earlier ones, the file's own winning. Answers what this file used. */
async function remember(tx: Tx, c: Context<Env>, kind: ImportKind, map: ImportMap, names: string[]): Promise<ImportMap> {
  const used: ImportMap = Object.fromEntries(names.filter((h) => h && Object.hasOwn(map, h)).map((h) => [h, map[h] as ImportColumn | null]));
  const [had] = await tx.select({ matches: importMatches.matches }).from(importMatches).where(eq(importMatches.kind, kind));
  const matches = { ...had?.matches, ...used };
  await tx
    .insert(importMatches)
    .values({ kind, matches, updatedBy: c.var.userId })
    .onConflictDoUpdate({ target: [importMatches.tenantId, importMatches.kind], set: { matches, updatedAt: new Date(), updatedBy: c.var.userId } });
  return used;
}

export function importRoutes(db: Db, geocoding: GeocodingAdapter, cardPlace?: CardPlaceOf) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const limit = bodyLimit({ maxSize: IMPORT_MAX_BYTES + 64 * 1024, onError: (c) => fail(c, 400, "TOO_LARGE", "The file must be 2 MB or smaller") });

  /** The kind from the path, the file's text, read in memory only, and the column matches sent with it (D-176). */
  async function read(c: Context<Env>): Promise<{ kind: ImportKind; text: string; name: string; map: ImportMap | null } | null> {
    const kind = IMPORT_KINDS.find((k) => k === c.req.param("kind"));
    if (!kind) return null;
    const form = await c.req.parseBody().catch(() => null);
    const map = mapOf(form?.map);
    const file = form?.file;
    if (!(file instanceof File) || file.size === 0) throw new Invalid("Choose a CSV file to import");
    if (file.size > IMPORT_MAX_BYTES) throw new Invalid("The file must be 2 MB or smaller");
    const bytes = new Uint8Array(await file.arrayBuffer());
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new Invalid("The file is not UTF-8 text. Save it from the spreadsheet as CSV UTF-8");
    }
    if (text.includes("\u0000")) throw new Invalid("This file is not a CSV. Save it from the spreadsheet as CSV UTF-8");
    return { kind, text, name: file.name, map };
  }

  /** The matches as sent: an object of column names to a Tendline column name or null. The values are checked with the file. */
  function mapOf(sent: unknown): ImportMap | null {
    if (sent === undefined) return null;
    let map: unknown;
    try {
      map = typeof sent === "string" ? JSON.parse(sent) : null;
    } catch {
      map = null;
    }
    const fine = typeof map === "object" && map !== null && !Array.isArray(map) && Object.values(map).every((v) => v === null || typeof v === "string");
    if (!fine) throw new Invalid("The column matches could not be read. Match the columns again");
    return map as ImportMap;
  }

  /** The last matches for this kind, to match the next file of the same layout (D-176). */
  const rememberedOf = async (tx: Tx, kind: ImportKind): Promise<ImportMap> =>
    (await tx.select({ matches: importMatches.matches }).from(importMatches).where(eq(importMatches.kind, kind)))[0]?.matches ?? {};

  const ctxOf = async (c: Context<Env>): Promise<Ctx> => ({ c, geocoding, cardPrefix: cardPlace ? (await cardPlace(c)).prefix : null });

  // D-176: the file's own columns, a few of their first values, and Tendline's match for each. Nothing is saved
  // and nothing is audited: the values are the person's own file, read back to them, and no record was opened.
  r.post("/settings/import/:kind/columns", limit, async (c) => {
    const got = await read(c);
    if (!got) return fail(c, 404, "NOT_FOUND", "No such import");
    const table = parseCsv(got.text);
    const { names, problems } = namesOf(table);
    const body = table.slice(1);
    if (body.length > IMPORT_MAX_ROWS) problems.push(`The file has ${body.length} rows. Import at most ${IMPORT_MAX_ROWS} at a time`);
    const remembered = await inTenant(c, (tx) => rememberedOf(tx, got.kind));
    const kept = names.filter(Boolean);
    const matches = suggestImportMatches(got.kind, kept, remembered);
    const headers = kept.map((header, i) => {
      const at = names.indexOf(header);
      const samples = body.map((cells) => (cells[at] ?? "").trim()).filter(Boolean).slice(0, 3).map((v) => (v.length > 60 ? `${v.slice(0, 59)}…` : v));
      return { header, samples, ...matches[i]! };
    });
    return c.json({ kind: got.kind, headers, rows: body.length, fileProblems: problems } satisfies ImportColumns);
  });

  // Every row with its problems. Nothing is saved, and nothing is written to the audit log: no record was opened.
  r.post("/settings/import/:kind/preview", limit, async (c) => {
    const got = await read(c);
    if (!got) return fail(c, 404, "NOT_FOUND", "No such import");
    const ctx = await ctxOf(c);
    const { preview } = await inTenant(c, (tx) => check(tx, got.kind, got.text, ctx, got.map));
    return c.json(preview);
  });

  // Every row, or none. The file is checked again here: what was previewed is not trusted.
  r.post("/settings/import/:kind", limit, async (c) => {
    const got = await read(c);
    if (!got) return fail(c, 404, "NOT_FOUND", "No such import");
    const ctx = await ctxOf(c);
    const result = await inTenant(c, async (tx): Promise<ImportResult | ImportPreview> => {
      const { preview, saves } = await check(tx, got.kind, got.text, ctx, got.map);
      if (preview.fileProblems.length || preview.withProblems || !preview.rows.length) return preview;
      for (const save of saves) await save(tx);
      const updated = preview.rows.filter((row) => row.action === "update").length;
      const added = preview.rows.length - updated;
      // D-176: the matches are kept for the next file of the same layout, and named in the import's audit row.
      // Column names and codes only, never a cell.
      const matches = got.map ? await remember(tx, c, got.kind, got.map, namesOf(parseCsv(got.text)).names) : null;
      await tx.insert(auditEvents).values(audit(c, "create", "import", null, null, { kind: got.kind, count: preview.rows.length, added, updated, ...(matches ? { matches } : {}) }));
      return { kind: got.kind, added, updated };
    });
    if ("rows" in result) {
      const message = result.fileProblems[0] ?? (result.rows.length ? `${result.withProblems} rows have problems. Nothing was saved` : "The file has no rows to import");
      return fail(c, 400, "IMPORT_PROBLEMS", message);
    }
    return c.json(result, 201);
  });

  return r;
}
