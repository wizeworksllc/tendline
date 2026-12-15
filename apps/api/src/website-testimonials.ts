// WEB-15: what people say about the agency, kept in Settings: Website and
// shown on its testimonials page and home page. Each quote is added with the
// staff member's word that the person agreed in writing; who confirmed it and
// when stay with the quote. The log keeps which quote changed, never its words.
import { Hono, type Context } from "hono";
import { asc, count, desc, eq } from "drizzle-orm";
import { auditEvents, websiteTestimonials, withTenant, type Db, type Tx } from "@tendline/db";
import { MAX_TESTIMONIALS, type Testimonial, type TestimonialInput } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { fail, UUID, zoneOf, type Env } from "./http.ts";
import { Invalid, parseTestimonial } from "./parse.ts";

const NONE = "There is no such testimonial";

/** Every quote, shown and hidden, in the agency's order. */
export async function testimonialsOf(tx: Tx): Promise<Testimonial[]> {
  const rows = await tx.select().from(websiteTestimonials).orderBy(asc(websiteTestimonials.position), desc(websiteTestimonials.createdAt));
  return rows.map((r) => ({
    id: r.id,
    quote: r.quote,
    name: r.name,
    role: r.role,
    service: r.service,
    position: r.position,
    shown: r.shown,
    consentedAt: r.consentedAt.toISOString(),
  }));
}

export function websiteTestimonialRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.post("/website/testimonials", async (c) => {
    // A new quote has every field but shown, which starts true. The parser refuses one without consent.
    const input = parseTestimonial(await c.req.json().catch(() => null), false) as Omit<TestimonialInput, "consent">;
    const testimonials = await inTenant(c, async (tx) => {
      const [{ n }] = (await tx.select({ n: count() }).from(websiteTestimonials)) as [{ n: number }];
      if (n >= MAX_TESTIMONIALS) throw new Invalid(`Keep ${MAX_TESTIMONIALS} testimonials at most. Remove a hidden one first`);
      const [row] = await tx
        .insert(websiteTestimonials)
        .values({ ...input, consentedBy: c.var.userId, createdBy: c.var.userId, updatedBy: c.var.userId })
        .returning({ id: websiteTestimonials.id });
      await tx.insert(auditEvents).values(audit(c, "create", "website_testimonial", row!.id, null, { consent: true }));
      return testimonialsOf(tx);
    });
    return c.json({ testimonials }, 201);
  });

  r.patch("/website/testimonials/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NONE);
    const input = parseTestimonial(await c.req.json().catch(() => null), true);
    const testimonials = await inTenant(c, async (tx) => {
      const done = await tx
        .update(websiteTestimonials)
        .set({ ...input, updatedAt: new Date(), updatedBy: c.var.userId })
        .where(eq(websiteTestimonials.id, id))
        .returning({ id: websiteTestimonials.id });
      if (!done[0]) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "website_testimonial", id, null, { fields: Object.keys(input) }));
      return testimonialsOf(tx);
    });
    return testimonials ? c.json({ testimonials }) : fail(c, 404, "NOT_FOUND", NONE);
  });

  r.delete("/website/testimonials/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NONE);
    const testimonials = await inTenant(c, async (tx) => {
      const gone = await tx.delete(websiteTestimonials).where(eq(websiteTestimonials.id, id)).returning({ id: websiteTestimonials.id });
      if (!gone[0]) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "website_testimonial", id, null, { removed: true }));
      return testimonialsOf(tx);
    });
    return testimonials ? c.json({ testimonials }) : fail(c, 404, "NOT_FOUND", NONE);
  });

  return r;
}
