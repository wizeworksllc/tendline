// The settings import (TEN-07): loads every agency folder under tenants/ into
// the database. Generic: it never names an agency. Configuration only; it
// refuses any file it does not know, so client data cannot ride along.
import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { isNull, sql } from "drizzle-orm";
import { connect } from "./client.ts";
import {
  agencySettings,
  credentialTypes,
  holidays,
  noteTemplates,
  planTemplates,
  regionalCenters,
  serviceEligibility,
  tenantBranding,
  tenantDomains,
  tenants,
  vendorServiceRates,
  vendorServices,
} from "./schema.ts";
import {
  CLIENT_SERVICES,
  PLAN_SECTION_KINDS,
  PLAN_TYPES,
  SIGNER_ROLES,
  type ClientService,
  type NoteField,
  type PlanSectionTemplate,
  type PlanType,
  type SignerRole,
  type StaffRole,
  isReservedSlug,
  CONSULTANT_APP_RULES,
  type ConsultantAppRule,
} from "@tendline/contracts";
import { cleanNoteFields } from "@tendline/domain";
import { withTenant } from "./tenant.ts";
import type { Tx } from "./client.ts";

interface TenantFile {
  slug: string;
  name: string;
  defaultLanguage?: "en" | "es";
  timeZone?: string;
  domains?: { host: string; kind: "app" | "field" | "portal" | "website" | "card"; primary?: boolean }[];
  flags?: Record<string, boolean>;
}

interface BrandingFile {
  displayName: string;
  shortName?: string;
  theme: Record<string, unknown>;
  supportEmail?: string;
  supportPhone?: string;
  crisisLineNumber?: string;
  privacyUrl?: string;
  termsUrl?: string;
  terminology?: Record<string, { en: string; es: string }>;
}

interface VendorServiceFile {
  name: string;
  vendorNumber: string;
  serviceCode: string;
  subCode?: string;
  unit: "15min" | "hour" | "day" | "visit";
  /** Which note template a visit for this service uses. */
  kind: ClientService;
  rates: { rateCents: number; effectiveFrom: string }[];
}

interface RegionalCenterFile {
  name: string;
  shortName?: string;
  counties?: string[];
  invoiceMethod?: "ebilling" | "paper";
  worksheetGrouping?: "client_authorization" | "client" | "service";
  unitRounding?: "per_visit" | "per_month";
  unitsPeriod?: "month" | "total";
  layoutCheckedOn?: string;
  vendorContactName?: string;
  vendorContactPhone?: string;
  ebillingNotes?: string;
  services?: VendorServiceFile[];
}

interface CredentialTypeFile {
  name: string;
  requiredFor?: StaffRole[];
  expires?: boolean;
}

interface PlanTemplateFile {
  type: PlanType;
  name: string;
  /** D-40: the plan's name in Spanish. Each section may carry `es: { title, hint }`. */
  nameEs?: string;
  sections: PlanSectionTemplate[];
  signerRoles?: SignerRole[];
  reviewMonths?: number | null;
}

interface NoteTemplateFile {
  service: ClientService;
  name: string;
  fields: NoteField[];
}

interface HolidayFile {
  day: string;
  name: string;
}

/** D-175: how an agency starts. Each is on when the file does not say. */
type RulesFile = Partial<Record<ConsultantAppRule, boolean>>;

interface EligibilityFile {
  service: ClientService;
  minAge: number;
}

/** A template file the import refuses: an unknown type, kind or role, or a repeated section key. */
function checkPlanTemplate(t: PlanTemplateFile, where: string) {
  const bad = (why: string) => new Error(`${where}: ${t.type ?? "template"}: ${why}`);
  if (!PLAN_TYPES.includes(t.type)) throw bad(`unknown plan type`);
  if (!t.name?.trim()) throw bad("name is empty");
  if (t.nameEs !== undefined && !t.nameEs.trim()) throw bad("nameEs is empty");
  if (!Array.isArray(t.sections) || !t.sections.length) throw bad("no sections");
  const keys = new Set<string>();
  for (const s of t.sections) {
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(s.key ?? "")) throw bad(`section key "${s.key}" must be lower-case letters, digits and _`);
    if (keys.has(s.key)) throw bad(`section key "${s.key}" is repeated`);
    keys.add(s.key);
    if (!s.title?.trim()) throw bad(`section "${s.key}" has no title`);
    if (!PLAN_SECTION_KINDS.includes(s.kind)) throw bad(`section "${s.key}" has an unknown kind`);
    if (s.targets && s.kind !== "rows") throw bad(`section "${s.key}" lists target behaviors, so its kind must be rows`);
    if (s.es !== undefined && !s.es.title?.trim()) throw bad(`section "${s.key}" has a Spanish part with no title`);
  }
  for (const r of t.signerRoles ?? []) if (!SIGNER_ROLES.includes(r)) throw bad(`unknown signer role "${r}"`);
}

/** Blank in the database: the import may fill it. */
const fillBlank = (column: string) =>
  sql.raw(`CASE WHEN regional_centers.${column} IS NULL THEN excluded.${column} ELSE regional_centers.${column} END`);

/**
 * Adds a Regional Center, its services and their rates. Re-running the import
 * only fills what is missing; it never overwrites what staff changed in the app.
 */
async function importCenter(tx: Tx, c: RegionalCenterFile) {
  const [center] = await tx
    .insert(regionalCenters)
    .values({
      name: c.name,
      shortName: c.shortName ?? null,
      counties: c.counties ?? [],
      invoiceMethod: c.invoiceMethod ?? "ebilling",
      worksheetGrouping: c.worksheetGrouping ?? "client_authorization",
      unitRounding: c.unitRounding ?? "per_visit",
      unitsPeriod: c.unitsPeriod ?? "month",
      layoutCheckedOn: c.layoutCheckedOn ?? null,
      vendorContactName: c.vendorContactName ?? null,
      vendorContactPhone: c.vendorContactPhone ?? null,
      ebillingNotes: c.ebillingNotes ?? null,
    })
    .onConflictDoUpdate({
      target: [regionalCenters.tenantId, regionalCenters.name],
      set: {
        shortName: fillBlank("short_name"),
        counties: sql.raw(
          "CASE WHEN regional_centers.counties = '{}' THEN excluded.counties ELSE regional_centers.counties END",
        ),
        layoutCheckedOn: fillBlank("layout_checked_on"),
        vendorContactName: fillBlank("vendor_contact_name"),
        vendorContactPhone: fillBlank("vendor_contact_phone"),
        ebillingNotes: fillBlank("ebilling_notes"),
      },
    })
    .returning({ id: regionalCenters.id });

  for (const s of c.services ?? []) {
    if (!CLIENT_SERVICES.includes(s.kind)) throw new Error(`${c.name}: service "${s.name}" needs a kind: ${CLIENT_SERVICES.join(", ")}`);
    const fields = { vendorNumber: s.vendorNumber, serviceCode: s.serviceCode, subCode: s.subCode ?? null };
    await tx
      .insert(vendorServices)
      .values({ ...fields, regionalCenterId: center!.id, name: s.name, unit: s.unit, kind: s.kind })
      .onConflictDoNothing();
    // A service added before kinds existed gets its kind; one already set is left alone.
    const [service] = await tx
      .update(vendorServices)
      .set({ kind: sql`coalesce(${vendorServices.kind}, ${s.kind})` })
      .where(
        sql`${vendorServices.regionalCenterId} = ${center!.id} and ${vendorServices.vendorNumber} = ${fields.vendorNumber}
          and ${vendorServices.serviceCode} = ${fields.serviceCode}
          and ${vendorServices.subCode} is not distinct from ${fields.subCode}`,
      )
      .returning({ id: vendorServices.id });
    for (const r of s.rates) {
      await tx
        .insert(vendorServiceRates)
        .values({ vendorServiceId: service!.id, rateCents: r.rateCents, effectiveFrom: r.effectiveFrom })
        .onConflictDoNothing();
    }
  }
}

/**
 * An address for every surface under one suffix: app.tk.localhost, portal.tk.localhost,
 * tk.localhost ... on a laptop; app.tk.dev.tendline.app ... on a nonprod cluster.
 */
export function suffixDomains(slug: string, suffix: string): NonNullable<TenantFile["domains"]> {
  return [
    { host: `app.${slug}.${suffix}`, kind: "app", primary: true },
    { host: `field.${slug}.${suffix}`, kind: "field", primary: true },
    { host: `portal.${slug}.${suffix}`, kind: "portal", primary: true },
    { host: `${slug}.${suffix}`, kind: "website", primary: true },
  ];
}

/** Local addresses for every surface: app.tk.localhost, portal.tk.localhost, tk.localhost ... */
export function localDomains(slug: string): NonNullable<TenantFile["domains"]> {
  return suffixDomains(slug, "localhost");
}

const SUFFIX = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

async function readJson<T>(path: string): Promise<T | null> {
  return existsSync(path) ? (JSON.parse(await readFile(path, "utf8")) as T) : null;
}

export async function importTenants(opts: {
  ownerUrl: string;
  tenantsDir: string;
  withLocalDomains?: boolean;
  /** A nonprod cluster's suffix, such as dev.tendline.app. Not with withLocalDomains: each sets the primary addresses. */
  domainSuffix?: string;
  log?: (line: string) => void;
}): Promise<string[]> {
  if (opts.withLocalDomains && opts.domainSuffix) throw new Error("Use local addresses or a domain suffix, not both");
  if (opts.domainSuffix !== undefined && !SUFFIX.test(opts.domainSuffix)) throw new Error(`Not a domain suffix: ${opts.domainSuffix}`);
  const log = opts.log ?? (() => {});
  const { db, close } = connect(opts.ownerUrl, { max: 1 });
  const done: string[] = [];
  try {
    const folders = (await readdir(opts.tenantsDir, { withFileTypes: true }))
      .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
      .map((d) => d.name)
      .sort();

    for (const folder of folders) {
      const dir = join(opts.tenantsDir, folder);
      const t = await readJson<TenantFile>(join(dir, "tenant.json"));
      if (!t?.slug) continue;
      if (isReservedSlug(t.slug)) throw new Error(`tenants/${folder}: "${t.slug}" is kept for Tendline's own addresses (RESERVED_TENANT_SLUGS)`);

      const [row] = await db
        .insert(tenants)
        .values({
          slug: t.slug,
          name: t.name,
          status: "active",
          // TEN-07: an agency the import adds goes live now. One it already has keeps its moment.
          wentLiveAt: new Date(),
          defaultLanguage: t.defaultLanguage ?? "en",
          timeZone: t.timeZone ?? "America/Los_Angeles",
          featureFlags: t.flags ?? {},
        })
        .onConflictDoUpdate({
          target: tenants.slug,
          set: {
            name: t.name,
            // 0079: once the agency changes these on Settings: General, the file no longer does.
            defaultLanguage: sql`case when ${tenants.settingsEditedAt} is null then excluded.default_language else ${tenants.defaultLanguage} end`,
            timeZone: sql`case when ${tenants.settingsEditedAt} is null then excluded.time_zone else ${tenants.timeZone} end`,
            featureFlags: t.flags ?? {},
          },
        })
        .returning({ id: tenants.id });
      const tenantId = row!.id;
      // PLAT-01: the agency's sign-in organization shares the tenant's id (migration 0030).
      await db.execute(sql`insert into auth.organization (id, name, slug) values (${tenantId}, ${t.name}, ${t.slug})
        on conflict (id) do update set name = excluded.name, slug = excluded.slug`);
      await db.execute(sql`update platform.tenants set auth_org_id = id::text where id = ${tenantId} and auth_org_id is null`);

      const extra = opts.withLocalDomains ? localDomains(t.slug) : opts.domainSuffix ? suffixDomains(t.slug, opts.domainSuffix) : [];
      // TEN-07: an address Tendline makes itself (local or the nonprod suffix) needs no DNS check.
      const ours = new Set(extra.map((d) => d.host.toLowerCase()));
      const domains = [...(t.domains ?? []), ...extra];
      for (const d of domains) {
        const host = d.host.toLowerCase();
        await db
          .insert(tenantDomains)
          .values({ tenantId, host, kind: d.kind, isPrimary: d.primary ?? false, ...(ours.has(host) ? { verifiedAt: new Date(), checkedAt: new Date(), checkState: "connected" as const } : {}) })
          .onConflictDoNothing({ target: [tenantDomains.tenantId, tenantDomains.host] });
      }

      const b = await readJson<BrandingFile>(join(dir, "branding", "branding.json"));
      if (b) {
        const values = {
          displayName: b.displayName,
          shortName: b.shortName ?? null,
          theme: b.theme,
          supportEmail: b.supportEmail ?? null,
          supportPhone: b.supportPhone ?? null,
          crisisLineNumber: b.crisisLineNumber ?? null,
          privacyUrl: b.privacyUrl ?? null,
          termsUrl: b.termsUrl ?? null,
          terminology: b.terminology ?? {},
          updatedAt: sql`now()`,
        };
        await db
          .insert(tenantBranding)
          .values({ tenantId, ...values })
          .onConflictDoUpdate({ target: tenantBranding.tenantId, set: values, setWhere: isNull(tenantBranding.editedAt) });
      }

      const centers = await readJson<RegionalCenterFile[]>(join(dir, "settings", "regional-centers.json"));
      if (centers?.length) {
        await withTenant(db, { tenantId }, async (tx) => {
          for (const c of centers) await importCenter(tx, c);
        });
      }

      // STAFF-02. Adds types not there yet; never overwrites what staff changed in the app.
      const credTypes = await readJson<CredentialTypeFile[]>(join(dir, "settings", "credential-types.json"));
      if (credTypes?.length) {
        await withTenant(db, { tenantId }, async (tx) => {
          await tx
            .insert(credentialTypes)
            .values(credTypes.map((ct) => ({ name: ct.name, requiredFor: ct.requiredFor ?? [], expires: ct.expires ?? true })))
            .onConflictDoNothing({ target: [credentialTypes.tenantId, credentialTypes.name] });
        });
      }

      // REF-04. The days the referral clock skips. Adds days not there yet.
      const holidayFile = join(dir, "settings", "holidays.json");
      const days = await readJson<HolidayFile[]>(holidayFile);
      if (days?.length) {
        for (const h of days) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(h.day ?? "") || !h.name?.trim()) throw new Error(`${holidayFile}: each holiday needs a day (YYYY-MM-DD) and a name`);
        }
        await withTenant(db, { tenantId }, async (tx) => {
          await tx
            .insert(holidays)
            .values(days.map((h) => ({ day: h.day, name: h.name })))
            .onConflictDoNothing({ target: [holidays.tenantId, holidays.day] });
        });
      }

      // D-175. What the consultant app shows. Only a switch nobody has chosen in the app is filled.
      const switchFile = join(dir, "settings", "rules.json");
      const switches = await readJson<RulesFile>(switchFile);
      if (switches) {
        for (const [key, on] of Object.entries(switches)) {
          if (!(CONSULTANT_APP_RULES as readonly string[]).includes(key) || typeof on !== "boolean") throw new Error(`${switchFile}: ${key} must be one of ${CONSULTANT_APP_RULES.join(", ")}, true or false`);
        }
        await withTenant(db, { tenantId }, async (tx) => {
          await tx
            .insert(agencySettings)
            .values({ driveTimes: switches.driveTimes ?? null, payMiles: switches.payMiles ?? null })
            .onConflictDoUpdate({
              target: agencySettings.tenantId,
              set: { driveTimes: sql`coalesce(${agencySettings.driveTimes}, excluded.drive_times)`, payMiles: sql`coalesce(${agencySettings.payMiles}, excluded.pay_miles)` },
            });
        });
      }

      // REF-07. The youngest client each service takes without a case-by-case review.
      const eligibilityFile = join(dir, "settings", "eligibility.json");
      const rules = await readJson<EligibilityFile[]>(eligibilityFile);
      if (rules?.length) {
        for (const r of rules) {
          if (!CLIENT_SERVICES.includes(r.service) || !Number.isInteger(r.minAge)) throw new Error(`${eligibilityFile}: each rule needs a known service and a whole-number minAge`);
        }
        await withTenant(db, { tenantId }, async (tx) => {
          await tx
            .insert(serviceEligibility)
            .values(rules.map((r) => ({ service: r.service, minAge: r.minAge })))
            .onConflictDoNothing({ target: [serviceEligibility.tenantId, serviceEligibility.service] });
        });
      }

      // CLIENT-03. A plan keeps its own copy of the sections, so a changed template
      // changes only plans started after it. A template staff changed on Settings:
      // Plan templates (edited_at set) is not written again.
      const planFile = join(dir, "templates", "plans.json");
      const planTemplateRows = await readJson<PlanTemplateFile[]>(planFile);
      if (planTemplateRows?.length) {
        for (const pt of planTemplateRows) checkPlanTemplate(pt, planFile);
        await withTenant(db, { tenantId }, async (tx) => {
          for (const pt of planTemplateRows) {
            const values = { name: pt.name, nameEs: pt.nameEs?.trim() || null, sections: pt.sections, signerRoles: pt.signerRoles ?? [], reviewMonths: pt.reviewMonths ?? null };
            await tx
              .insert(planTemplates)
              .values({ type: pt.type, ...values })
              .onConflictDoUpdate({ target: [planTemplates.tenantId, planTemplates.type], set: { ...values, updatedAt: sql`now()` }, setWhere: isNull(planTemplates.editedAt) });
          }
        });
      }

      // VISIT-07. Only a service with no template gets this one: after that the
      // agency changes it in the app, and each save is a new version.
      const noteFile = join(dir, "templates", "notes.json");
      const noteRows = await readJson<NoteTemplateFile[]>(noteFile);
      if (noteRows?.length) {
        const checked = noteRows.map((n) => {
          const bad = (why: string) => new Error(`${noteFile}: ${n.service ?? "template"}: ${why}`);
          if (!CLIENT_SERVICES.includes(n.service)) throw bad("unknown service");
          if (!n.name?.trim()) throw bad("name is empty");
          try {
            return { service: n.service, name: n.name.trim(), fields: cleanNoteFields(n.fields) };
          } catch (e) {
            throw bad((e as Error).message);
          }
        });
        if (new Set(checked.map((n) => n.service)).size !== checked.length) throw new Error(`${noteFile}: a service is listed twice`);
        await withTenant(db, { tenantId }, async (tx) => {
          for (const n of checked) {
            await tx.insert(noteTemplates).values({ ...n, version: 1 }).onConflictDoNothing({ target: [noteTemplates.tenantId, noteTemplates.service, noteTemplates.version] });
          }
        });
      }

      log(`${t.slug}: ${domains.map((d) => d.host).join(", ") || "no domains"}`);
      done.push(t.slug);
    }
  } finally {
    await close();
  }
  return done;
}
