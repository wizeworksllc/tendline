// One pass of the worker's jobs over every agency (D-31). Each agency runs in its
// own transaction and scope, behind a transaction lock, so two workers never
// run the same agency at once: the second skips it and the next pass catches up.
import { sql } from "drizzle-orm";
import { domainsOf, endMembership, getMailBranding, recordStorage, switchOffLeavers, withTenant, type Db } from "@tendline/db";
import { mailBrand } from "@tendline/mail";
import type { EmailAdapter } from "@tendline/adapter-email";
import type { Release } from "@tendline/contracts";
import { makeNotices } from "./alerts.ts";
import { sendContentEmails } from "./content-emails.ts";
import { sendDigests } from "./digest.ts";
import { sendReleaseEmails } from "./release-emails.ts";
import { sendReportEmails } from "./report-emails.ts";
import { escalateOverdueTasks, settleCrisisTasks } from "./tasks.ts";

export interface RunOptions {
  email: EmailAdapter;
  /** The staff app's address, with {host} for the agency's own host: "https://{host}". */
  staffOrigin: string;
  /** The consultant app's address, the same way. */
  fieldOrigin: string;
  /** The family portal's address, the same way (CONTENT-07). */
  portalOrigin: string;
  /** REL-19: the releases to email about, newest first: releasesToEmail, so none outside production. */
  releases: Release[];
  /** The time of this pass. A test sets it. */
  now?: Date;
}

export interface AgencyResult {
  slug: string;
  /** False when another worker held this agency. */
  ran: boolean;
  notices: number;
  emails: number;
  /** D-59: staff switched off because their last day ended. */
  leavers: number;
}

export async function runOnce(db: Db, opts: RunOptions): Promise<AgencyResult[]> {
  const agencies = await db.execute<{ tenant_id: string; slug: string }>(sql`select tenant_id, slug from platform.working_tenants()`);
  const results: AgencyResult[] = [];
  for (const a of agencies) {
    // Connected main addresses first (current_tenant_domains). They live in the shared database, wherever the agency's data is.
    const hosts = (await domainsOf(db, a.tenant_id)).filter((h) => h.kind === "app" || h.kind === "field" || h.kind === "portal");
    const result = await withTenant(db, { tenantId: a.tenant_id }, async (tx) => {
      const [lock] = await tx.execute<{ got: boolean }>(sql`select pg_try_advisory_xact_lock(hashtext('tendline.worker.' || ${a.tenant_id})) as got`);
      if (!lock!.got) return { slug: a.slug, ran: false, notices: 0, emails: 0, leavers: 0, signIns: [] as string[] };
      const left = await switchOffLeavers(tx);
      const leavers = left.ids.length;
      const signIns = left.userIds;
      // CRISIS-04, TASK-03: crisis follow-ups and their tasks agree, then overdue tasks tell supervisors.
      await settleCrisisTasks(tx);
      const notices = (await makeNotices(tx)) + (await escalateOverdueTasks(tx));
      const app = hosts.find((h) => h.kind === "app")?.host;
      const field = hosts.find((h) => h.kind === "field")?.host;
      // With no staff app address there is no link to send: the notices wait in the app.
      if (!app) return { slug: a.slug, ran: true, notices, emails: 0, leavers, signIns };
      const branding = await getMailBranding(db, app);
      if (!branding) return { slug: a.slug, ran: true, notices, emails: 0, leavers, signIns };
      const brand = mailBrand(branding);
      const staffApp = opts.staffOrigin.replace("{host}", app);
      const digests = await sendDigests(tx, opts.email, { brand, staffApp, fieldApp: field ? opts.fieldOrigin.replace("{host}", field) : null });
      const portal = hosts.find((h) => h.kind === "portal")?.host;
      const news = portal ? await sendContentEmails(tx, opts.email, { brand, portal: opts.portalOrigin.replace("{host}", portal) }) : 0;
      const releases = await sendReleaseEmails(tx, opts.email, { brand, staffApp, releases: opts.releases, now: opts.now ?? new Date() });
      const emails = digests + news + releases + (await sendReportEmails(tx, opts.email, { brand, staffApp }));
      return { slug: a.slug, ran: true, notices, emails, leavers, signIns };
    });
    // Their sign-ins end once the switch-off is saved. Each request already refuses an inactive person.
    for (const userId of result.signIns) await endMembership(db, { tenantId: a.tenant_id, userId });
    results.push({ slug: result.slug, ran: result.ran, notices: result.notices, emails: result.emails, leavers: result.leavers });
  }
  // TEN-11: this month's storage for every agency the Usage page counts, suspended ones too.
  // The month's last pass leaves its month-end size, which the page shows for a past month.
  for (const a of await db.execute<{ tenant_id: string }>(sql`select tenant_id from platform.counted_tenants()`)) {
    await withTenant(db, { tenantId: a.tenant_id }, (tx) => recordStorage(tx));
  }
  // TEN-11: the console's Health box shows when the worker last finished a pass.
  await db.execute(sql`select platform.record_job_run('worker')`);
  return results;
}
