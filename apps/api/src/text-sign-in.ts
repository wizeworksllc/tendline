// PORTAL-01, PLAT-10: portal sign-in with a code sent by text. The code is an
// ordinary sign-in code for the person's portal sign-in (Better Auth's email
// code): the API finds the one portal sign-in whose contact row has this phone
// number and allows texts, makes the code, and texts it. Signing in checks it
// the same way the email form does, on the agency's portal address only.
// Both answers are the same whether or not the number is known, so nobody
// learns who has access. A text names the agency, never a client.
import { Hono, type Context } from "hono";
import { and, eq, sql } from "drizzle-orm";
import { authSchema, getMailBranding, recordAccess, resolveTenant, textsSent, withTenant, type Db } from "@tendline/db";
import type { Auth } from "@tendline/auth";
import { usNumber, type SmsAdapter } from "@tendline/adapter-sms";
import { CODE_MINUTES, LANG_HEADER } from "@tendline/contracts";
import { mailWords } from "@tendline/i18n";
import { fail } from "./http.ts";

/** One text per number per minute, per API process: enough to stop a stuck button or a script. */
const WAIT_MS = 60_000;
const lastSent = new Map<string, number>();

export function textSignInRoutes(
  db: Db,
  opts: { auth: Auth; sms: SmsAdapter | null; hostOf: (c: Context) => string; background?: ((task: Promise<unknown>) => void) | undefined },
) {
  const r = new Hono();

  /** The agency's portal on this address, or null. */
  const portalOf = async (host: string) => {
    const tenant = await resolveTenant(db, host);
    return tenant && tenant.domainKind === "portal" && ["onboarding", "active"].includes(tenant.tenantStatus) ? tenant : null;
  };

  /** The one portal sign-in with this number and texts allowed, with its email and language; null when none or more than one. */
  const signInFor = async (tenantId: string, e164: string) => {
    const ten = e164.slice(2);
    const rows = await withTenant(db, { tenantId }, (tx) =>
      tx.execute<{ user_id: string; language: string }>(sql`
        select distinct k.user_id, k.language from app.client_contacts k
        where k.user_id is not null and k.portal_invited_at is not null and k.archived_at is null
          and 'text' = any(k.contact_by)
          and right(regexp_replace(coalesce(k.phone, ''), '[^0-9]', '', 'g'), 10) = ${ten}`),
    );
    const users = [...new Set(rows.map((x) => x.user_id))];
    if (users.length !== 1) return null;
    const [member] = await db
      .select({ email: authSchema.user.email })
      .from(authSchema.member)
      .innerJoin(authSchema.user, eq(authSchema.user.id, authSchema.member.userId))
      .where(and(eq(authSchema.member.userId, users[0]!), eq(authSchema.member.organizationId, tenantId), eq(authSchema.member.role, "portal")));
    return member ? { email: member.email, language: rows[0]!.language } : null;
  };

  const phoneOf = (body: unknown) => {
    const raw = (body as { phone?: unknown } | null)?.phone;
    return typeof raw === "string" ? usNumber(raw) : null;
  };

  // Whether this address offers a code by text: only with a sender set up.
  r.get("/available", async (c) => c.json({ available: Boolean(opts.sms && (await portalOf(opts.hostOf(c)))) }));

  r.post("/send", async (c) => {
    const portal = opts.sms ? await portalOf(opts.hostOf(c)) : null;
    if (!portal || !opts.sms) return fail(c, 404, "NOT_FOUND", "Not found");
    const e164 = phoneOf(await c.req.json().catch(() => null));
    if (!e164) return fail(c, 400, "VALIDATION", "Enter a 10-digit phone number");
    const key = `${portal.tenantId}:${e164}`;
    const now = Date.now();
    if ((lastSent.get(key) ?? 0) + WAIT_MS > now) return c.json({ sent: true });
    // Old entries go once the map is large, so it never grows without end.
    if (lastSent.size > 10_000) for (const [k, at] of lastSent) if (at + WAIT_MS <= now) lastSent.delete(k);
    lastSent.set(key, now);
    const who = await signInFor(portal.tenantId, e164);
    // PLAT-01: the code is made and texted after the answer, so a known number takes no longer than an unknown one.
    const sms = opts.sms;
    const textCode = async () => {
      if (!who) return;
      const otp = await opts.auth.api.createVerificationOTP({ body: { email: who.email, type: "sign-in" }, headers: c.req.raw.headers });
      const branding = await getMailBranding(db, opts.hostOf(c));
      const screen = c.req.header(LANG_HEADER);
      const lang = screen === "es" || screen === "en" ? screen : who.language === "es" ? "es" : "en";
      // A failed send is not told apart from an unknown number: the person asks again or uses email.
      const sent = await sms
        .send({ to: e164, body: mailWords(lang).signInText(branding?.shortName ?? branding?.displayName ?? "", otp, CODE_MINUTES) })
        .then(() => true)
        .catch(() => {
          console.error(JSON.stringify({ event: "sms_failed", kind: "sign_in_code" }));
          return false;
        });
      // TEN-11: counted for the console's Usage page; no number and no words kept.
      if (sent) await withTenant(db, { tenantId: portal.tenantId }, (tx) => tx.insert(textsSent).values({ kind: "sign_in_code" }));
    };
    if (opts.background) opts.background(textCode());
    else await textCode();
    return c.json({ sent: true });
  });

  r.post("/sign-in", async (c) => {
    const portal = opts.sms ? await portalOf(opts.hostOf(c)) : null;
    if (!portal) return fail(c, 404, "NOT_FOUND", "Not found");
    const body = (await c.req.json().catch(() => null)) as { code?: unknown } | null;
    const e164 = phoneOf(body);
    const code = typeof body?.code === "string" ? body.code.trim() : "";
    const who = e164 && /^\d{6}$/.test(code) ? await signInFor(portal.tenantId, e164) : null;
    // PLAT-03: a try that never reaches Better Auth is a failed sign-in too.
    if (!who) await recordAccess(db, { tenantId: portal.tenantId, userId: null, app: "portal", what: "sign_in_failed" });
    if (!who) return fail(c, 400, "INVALID_OTP", "That code is wrong or has expired");
    // Better Auth checks the code, counts tries and makes the session on this address, as for an emailed code.
    return opts.auth.api.signInEmailOTP({ body: { email: who.email, otp: code }, headers: c.req.raw.headers, asResponse: true });
  });

  return r;
}
