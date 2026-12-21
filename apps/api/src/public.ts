// What the agency's website calls with no sign-in (REF-01, WEB-03, WEB-06).
// The tenant comes from the host, as everywhere else. Nothing here returns
// client data: the form's choices, a referral's reference and due time, and a
// card's short code. A referral is client data all the same, so it is written
// under the tenant's row-level security and audited as a system action.
import { createHash, randomUUID } from "node:crypto";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { and, asc, eq } from "drizzle-orm";
import { auditEvents, cards, agencySettings, domainsOf, getMailBranding, normalizeHost, referralFiles, regionalCenters, resolveTenant, vendorServices, withTenant, type Db, type Tx } from "@tendline/db";
import { referralReference } from "@tendline/domain";
import { referralFileKey, type StorageAdapter } from "@tendline/adapter-storage";
import type { EmailAdapter } from "@tendline/adapter-email";
import { mailBrand, newMessage, newReferral, referralReceived, sendMail } from "@tendline/mail";
import { CLIENT_SERVICES, DOCUMENT_MAX_BYTES, type ContentPage, type ContentShelf, type PublicCard, type PublicSite, type PublicReferralSent } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { cleanName, sniff } from "./documents.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { askedLang, pageOf, shelfOf } from "./content.ts";
import { mediaOf, sendMedia } from "./content-media.ts";
import { websiteOf } from "./general.ts";
import { sendSiteImage } from "./site-images.ts";
import { Invalid, parsePublicReferral } from "./parse.ts";
import { insertReferral, nowLocal } from "./referrals.ts";
import { insertMessage, parsePublicMessage } from "./website-messages.ts";

/** A visit code's token: 26 characters of base32 (VISIT-02). */
const TOKEN = /^[A-Z2-7]{26}$/;

/** Sends allowed from one address in one window, per agency. Enough for a coordinator with a caseload. */
const SEND_LIMIT = 10;
const WINDOW_MS = 60 * 60 * 1000;


export interface PublicOptions {
  storage: StorageAdapter;
  email: EmailAdapter;
  /** The address a request came from, to limit how often one sender can send. */
  clientAddress: (c: Context) => string;
  hostOf: (c: Context) => string;
  /** The staff app's address pattern, "https://{host}", for the link in the intake inbox's email. */
  staffOrigin?: string | undefined;
}

export function publicRoutes(db: Db, opts: PublicOptions) {
  const r = new Hono<Env>();
  const sends = new Map<string, number[]>();

  /** True when this sender may send now; counts the send. */
  const allowed = (key: string) => {
    const now = Date.now();
    const recent = (sends.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length >= SEND_LIMIT) {
      sends.set(key, recent);
      return false;
    }
    recent.push(now);
    sends.set(key, recent);
    // Keep the map small: drop senders with nothing recent.
    if (sends.size > 5000) for (const [k, v] of sends) if (!v.some((t) => now - t < WINDOW_MS)) sends.delete(k);
    return true;
  };

  // Every public route: the tenant from the host, no user.
  r.use("/*", async (c, next) => {
    const tenant = await resolveTenant(db, opts.hostOf(c));
    if (!tenant || !["onboarding", "active"].includes(tenant.tenantStatus)) return fail(c, 404, "UNKNOWN_HOST", "Not found");
    c.set("tenantId", tenant.tenantId);
    c.set("userId", null);
    c.set("replayAt", null);
    await next();
  });

  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/site", async (c) => {
    const domains = await domainsOf(db, c.var.tenantId);
    const body = await inTenant(c, async (tx): Promise<PublicSite> => {
      const centers = await tx
        .select({ id: regionalCenters.id, name: regionalCenters.name, counties: regionalCenters.counties })
        .from(regionalCenters)
        .where(eq(regionalCenters.active, true))
        .orderBy(asc(regionalCenters.name));
      const vendored = await tx
        .select({ kind: vendorServices.kind, code: vendorServices.serviceCode, vendorNumber: vendorServices.vendorNumber })
        .from(vendorServices)
        .innerJoin(regionalCenters, eq(regionalCenters.id, vendorServices.regionalCenterId))
        .where(and(eq(regionalCenters.active, true), eq(vendorServices.active, true)));
      const [settings] = await tx
        .select({ legalName: agencySettings.legalName, mainPhone: agencySettings.mainPhone, mailingAddress: agencySettings.mailingAddress })
        .from(agencySettings);
      const website = await websiteOf(tx);
      return {
        legalName: settings?.legalName ?? null,
        mainPhone: settings?.mainPhone ?? null,
        mailingAddress: settings?.mailingAddress ?? null,
        vendorNumbers: [...new Set(vendored.map((v) => v.vendorNumber))].sort(),
        // WEB-11: a closed role stays in the agency's settings, not on its site.
        // WEB-15: a hidden quote too.
        website: { ...website, roles: website.roles.filter((r) => r.open), testimonials: website.testimonials.filter((q) => q.shown) },
        staffHost: domains.find((d) => d.kind === "app" && d.is_primary)?.host ?? null,
        portalHost: domains.find((d) => d.kind === "portal" && d.is_primary)?.host ?? null,
        hasResources: (await shelfOf(tx, ["public"], "en")).length > 0,
        regionalCenters: centers,
        // WEB-13: a service the agency offers privately shows with no code.
        services: CLIENT_SERVICES.map((kind) => ({
          kind,
          codes: [...new Set(vendored.filter((v) => v.kind === kind).map((v) => v.code))].sort(),
          privatePay: website.services.some((s) => s.kind === kind && s.privatePay),
        })).filter((s) => s.codes.length > 0 || s.privatePay),
      };
    });
    c.header("Cache-Control", "public, max-age=60");
    return c.json(body);
  });

  // WEB-08: an image on the agency's website. Its ID is the address; the agency comes from the host.
  r.get("/media/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "No image with that ID");
    const w = Number(c.req.query("w"));
    // PLAT-10: ?as=email asks for a brand image's PNG copy, for the header of the agency's emails.
    return sendSiteImage(c, db, opts.storage, id, { width: Number.isInteger(w) && w > 0 ? w : null, email: c.req.query("as") === "email" });
  });

  // CONTENT-08: the agency's items for the public, and one of them. No sign-in; nothing about anyone.
  r.get("/resources", async (c) => {
    const body = await inTenant(c, async (tx): Promise<ContentShelf> => ({ items: await shelfOf(tx, ["public"], askedLang(c)) }));
    c.header("Cache-Control", "public, max-age=60");
    return c.json(body);
  });
  r.get("/resources/:id", async (c) => {
    const page = await inTenant(c, (tx) => pageOf(tx, c.req.param("id"), ["public"], askedLang(c)));
    if (!page) return fail(c, 404, "NOT_FOUND", "No page with that ID");
    c.header("Cache-Control", "public, max-age=60");
    return c.json(page satisfies ContentPage);
  });
  // CONTENT-05: a picture or PDF of a public item.
  r.get("/resources/:id/media/:mediaId", async (c) => {
    const id = c.req.param("id");
    const row = await inTenant(c, async (tx) => ((await pageOf(tx, id, ["public"], "en")) ? mediaOf(tx, id, c.req.param("mediaId")) : null));
    return row ? sendMedia(c, opts.storage, row, "public") : fail(c, 404, "NOT_FOUND", "No picture or file with that ID");
  });

  // REF-01: the public form. Multipart, so the authorization can come with it.
  r.post(
    "/referrals",
    bodyLimit({ maxSize: DOCUMENT_MAX_BYTES + 64 * 1024, onError: (c) => fail(c, 400, "TOO_LARGE", "The file must be 20 MB or smaller") }),
    async (c) => {
      if (!allowed(`${c.var.tenantId}:${opts.clientAddress(c)}`)) {
        return fail(c, 429, "TOO_MANY", "Too many referrals from here in the last hour. Email or call us instead.");
      }
      // all: ticked boxes come as one field sent more than once (REF-02's risks).
      const form = await c.req.parseBody({ all: true }).catch(() => null);
      if (!form) throw new Invalid("Send the form again");
      const fields = Object.fromEntries(
        Object.entries(form).filter(([k, v]) => typeof v === "string" || (k === "risks" && Array.isArray(v) && v.every((x) => typeof x === "string"))),
      );
      // A robot fills the field people never see: answer as if it worked, and keep nothing.
      if (typeof form.website === "string" && form.website.trim() !== "") {
        const t = await inTenant(c, (tx) => nowLocal(tx));
        return c.json({ reference: "R-0000-0000", respondBy: { day: t.today, time: "17:00" } } satisfies PublicReferralSent, 201);
      }
      const input = parsePublicReferral(fields);
      const file = form.file instanceof File && form.file.size > 0 ? form.file : null;
      if (file && file.size > DOCUMENT_MAX_BYTES) throw new Invalid("The file must be 20 MB or smaller");
      const bytes = file ? new Uint8Array(await file.arrayBuffer()) : null;
      const contentType = bytes ? sniff(bytes) : null;
      if (bytes && !contentType) throw new Invalid("The file is not a PDF or a photo. Attach a PDF, or a JPEG, PNG or HEIC photo.");

      const sent = await inTenant(c, async (tx) => {
        const t = await nowLocal(tx);
        const [day, time] = t.now.split("T") as [string, string];
        const [offered] = await tx
          .select({ id: vendorServices.id })
          .from(vendorServices)
          .where(and(eq(vendorServices.regionalCenterId, input.regionalCenterId), eq(vendorServices.kind, input.service), eq(vendorServices.active, true)))
          .limit(1);
        if (!offered) throw new Invalid("We don't offer that service through that Regional Center. Choose another service, or call us.");
        const { id, respondBy, due, agencyZone } = await insertReferral(tx, { ...input, source: "form", receivedAt: { day, time } }, null);
        if (bytes && contentType && file) {
          const fileId = randomUUID();
          const blobKey = referralFileKey(c.var.tenantId, id, fileId);
          await opts.storage.put(blobKey, bytes, contentType);
          await tx.insert(referralFiles).values({
            id: fileId,
            referralId: id,
            fileName: cleanName(file.name),
            contentType,
            sizeBytes: bytes.byteLength,
            sha256: createHash("sha256").update(bytes).digest("hex"),
            blobKey,
          });
        }
        await tx.insert(auditEvents).values(audit(c, "create", "referral", id, null, { source: "form", service: input.service, file: Boolean(bytes) }));
        const [settings] = await tx.select({ referralEmail: agencySettings.referralEmail }).from(agencySettings);
        // Main addresses first, from the shared database wherever the agency's data lives.
        const app = (await domainsOf(db, c.var.tenantId)).find((d) => d.kind === "app");
        return { reference: referralReference(id), respondBy, due, agencyZone, inbox: settings?.referralEmail ?? null, appHost: app?.host ?? null };
      });

      // Mail never blocks the referral: it is saved, and staff see it in the queue either way.
      // The site answered this request, so its agency has branding (the 404 above otherwise).
      const branding = await getMailBranding(db, opts.hostOf(c));
      // An email has no reader's device: the agency's clock, with its zone named (D-26).
      const brand = branding ? mailBrand(branding) : null;
      const times = { due: sent.due, zone: sent.agencyZone };
      const link = sent.appHost ? `${(opts.staffOrigin ?? "https://{host}").replace("{host}", sent.appHost)}/referrals` : null;
      // The site answered, so its agency has branding; without it there is no sender, and the referral still stands.
      if (brand) {
        await Promise.all([
          sendMail(
            opts.email,
            referralReceived,
            { reference: sent.reference, received: new Date(), ...times, site: normalizeHost(opts.hostOf(c)), canReply: Boolean(sent.inbox) },
            { to: input.coordinatorEmail, brand, replyTo: sent.inbox ?? undefined },
          ),
          sent.inbox ? sendMail(opts.email, newReferral, { reference: sent.reference, ...times, link }, { to: sent.inbox, brand }) : null,
        ]);
      }
      return c.json({ reference: sent.reference, respondBy: sent.respondBy } satisfies PublicReferralSent, 201);
    },
  );

  // WEB-16: the contact page's message. Kept in the agency's Messages; the email says only that one came in.
  r.post("/messages", async (c) => {
    if (!allowed(`message:${c.var.tenantId}:${opts.clientAddress(c)}`)) {
      return fail(c, 429, "TOO_MANY", "Too many messages from here in the last hour. Call or email us instead.");
    }
    const raw = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!raw) throw new Invalid("Send the form again");
    // A robot fills the field people never see: answer as if it worked, and keep nothing.
    if (typeof raw.website === "string" && raw.website.trim() !== "") return c.json({ received: true }, 201);
    const input = parsePublicMessage(raw);
    const sent = await inTenant(c, async (tx) => {
      const id = await insertMessage(tx, c, input);
      if (!id) return null;
      const [settings] = await tx.select({ referralEmail: agencySettings.referralEmail, publicEmail: agencySettings.publicEmail }).from(agencySettings);
      const app = (await domainsOf(db, c.var.tenantId)).find((d) => d.kind === "app");
      return { inbox: settings?.referralEmail ?? settings?.publicEmail ?? null, appHost: app?.host ?? null };
    });
    // The same form sent twice: kept once, and one email.
    if (sent?.inbox) {
      const branding = await getMailBranding(db, opts.hostOf(c));
      const link = sent.appHost ? `${(opts.staffOrigin ?? "https://{host}").replace("{host}", sent.appHost)}/messages` : null;
      if (branding) await sendMail(opts.email, newMessage, { link }, { to: sent.inbox, brand: mailBrand(branding) });
    }
    return c.json({ received: true }, 201);
  });

  // WEB-06: a visit code someone scanned with a phone camera. The short code only, never who it belongs to.
  r.get("/cards/:token", async (c) => {
    const token = c.req.param("token");
    if (!TOKEN.test(token)) return fail(c, 404, "NOT_FOUND", "No visit code like that");
    const card = await inTenant(c, async (tx) => {
      const [row] = await tx.select({ shortCode: cards.shortCode, deactivatedAt: cards.deactivatedAt }).from(cards).where(eq(cards.token, token));
      return row ?? null;
    });
    if (!card) return fail(c, 404, "NOT_FOUND", "No visit code like that");
    c.header("Cache-Control", "no-store");
    return c.json({ shortCode: card.deactivatedAt ? null : card.shortCode } satisfies PublicCard);
  });

  return r;
}
