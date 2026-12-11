// One pass of the worker's jobs over every agency (D-31). Each agency runs in its
// own transaction and scope, behind a transaction lock, so two workers never
// run the same agency at once: the second skips it and the next pass catches up.
import { sql } from "drizzle-orm";
import { getMailBranding, withTenant, type Db } from "@tendline/db";
import { mailBrand } from "@tendline/mail";
import type { EmailAdapter } from "@tendline/adapter-email";
import { makeNotices } from "./alerts.ts";
import { sendDigests } from "./digest.ts";

export interface RunOptions {
  email: EmailAdapter;
  /** The staff app's address, with {host} for the agency's own host: "https://{host}". */
  staffOrigin: string;
  /** The consultant app's address, the same way. */
  fieldOrigin: string;
}

export interface AgencyResult {
  slug: string;
  /** False when another worker held this agency. */
  ran: boolean;
  notices: number;
  emails: number;
}

export async function runOnce(db: Db, opts: RunOptions): Promise<AgencyResult[]> {
  const agencies = await db.execute<{ tenant_id: string; slug: string }>(sql`select tenant_id, slug from platform.working_tenants()`);
  const results: AgencyResult[] = [];
  for (const a of agencies) {
    const result = await withTenant(db, { tenantId: a.tenant_id }, async (tx) => {
      const [lock] = await tx.execute<{ got: boolean }>(sql`select pg_try_advisory_xact_lock(hashtext('tendline.worker.' || ${a.tenant_id})) as got`);
      if (!lock!.got) return { slug: a.slug, ran: false, notices: 0, emails: 0 };
      const notices = await makeNotices(tx);
      const hosts = await tx.execute<{ kind: string; host: string }>(sql`select kind, host from platform.current_tenant_domains() where kind in ('app', 'field') order by is_primary desc`);
      const app = hosts.find((h) => h.kind === "app")?.host;
      const field = hosts.find((h) => h.kind === "field")?.host;
      // With no staff app address there is no link to send: the notices wait in the app.
      if (!app) return { slug: a.slug, ran: true, notices, emails: 0 };
      const branding = await getMailBranding(db, app);
      if (!branding) return { slug: a.slug, ran: true, notices, emails: 0 };
      const emails = await sendDigests(tx, opts.email, {
        brand: mailBrand(branding),
        staffApp: opts.staffOrigin.replace("{host}", app),
        fieldApp: field ? opts.fieldOrigin.replace("{host}", field) : null,
      });
      return { slug: a.slug, ran: true, notices, emails };
    });
    results.push(result);
  }
  return results;
}
