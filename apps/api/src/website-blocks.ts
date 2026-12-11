// WEB-10: the home page sections an agency turns on, puts in order and fills
// with its own words, in Settings: Website. The public site reads them through
// websiteOf. A kind with no row has its default place, on/off and words.
import { Hono, type Context } from "hono";
import { asc } from "drizzle-orm";
import { auditEvents, websiteBlocks, withTenant, type Db, type Tx } from "@tendline/db";
import {
  DEFAULT_BLOCKS,
  WEBSITE_BLOCKS,
  type AudienceText,
  type WebsiteBlock,
  type WebsiteBlockKind,
  type WebsiteFact,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { fail, zoneOf, type Env } from "./http.ts";
import { parseBlockOrder, parseWebsiteBlock } from "./parse.ts";

const DEFAULT_PLACE = new Map<WebsiteBlockKind, { position: number; enabled: boolean }>([
  ["hero", { position: 0, enabled: true }],
  ...DEFAULT_BLOCKS.map((b, i) => [b.kind, { position: i + 1, enabled: b.enabled }] as const),
]);

/** Every section once: the top one first, then by the agency's order. */
export async function blocksOf(tx: Tx): Promise<WebsiteBlock[]> {
  const rows = await tx.select().from(websiteBlocks).orderBy(asc(websiteBlocks.position));
  const saved = new Map(rows.map((r) => [r.kind, r]));
  return WEBSITE_BLOCKS.map((kind) => {
    const row = saved.get(kind);
    const place = DEFAULT_PLACE.get(kind)!;
    return {
      position: row?.position ?? place.position,
      block: {
        kind,
        enabled: row?.enabled ?? place.enabled,
        title: row?.title ?? null,
        body: row?.body ?? null,
        facts: kind === "facts" ? ((row?.items ?? []) as WebsiteFact[]) : [],
        audiences: kind === "audiences" ? ((row?.items ?? []) as AudienceText[]) : [],
      } satisfies WebsiteBlock,
    };
  })
    .sort((a, b) => a.position - b.position || WEBSITE_BLOCKS.indexOf(a.block.kind) - WEBSITE_BLOCKS.indexOf(b.block.kind))
    .map((x) => x.block);
}

export function websiteBlockRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // The order of the movable sections: { kinds: [...] }, every one once.
  r.put("/website/blocks/order", async (c) => {
    const kinds = parseBlockOrder(await c.req.json().catch(() => null));
    const blocks = await inTenant(c, async (tx) => {
      for (const [i, kind] of kinds.entries()) {
        await tx
          .insert(websiteBlocks)
          .values({ kind, position: i + 1, enabled: DEFAULT_PLACE.get(kind)!.enabled, createdBy: c.var.userId, updatedBy: c.var.userId })
          .onConflictDoUpdate({ target: [websiteBlocks.tenantId, websiteBlocks.kind], set: { position: i + 1, updatedAt: new Date(), updatedBy: c.var.userId } });
      }
      await tx.insert(auditEvents).values(audit(c, "update", "website_block", null, null, { fields: ["order"] }));
      return blocksOf(tx);
    });
    return c.json({ blocks });
  });

  // One section: { enabled?, title?, body?, facts?, audiences? }.
  r.patch("/website/blocks/:kind", async (c) => {
    const kind = WEBSITE_BLOCKS.find((k) => k === c.req.param("kind"));
    if (!kind) return fail(c, 404, "NOT_FOUND", "There is no such section");
    const input = parseWebsiteBlock(kind, await c.req.json().catch(() => null));
    const blocks = await inTenant(c, async (tx) => {
      const changes: Partial<typeof websiteBlocks.$inferInsert> = {};
      if (input.enabled !== undefined) changes.enabled = input.enabled;
      if (input.title !== undefined) changes.title = input.title;
      if (input.body !== undefined) changes.body = input.body;
      if (input.facts !== undefined) changes.items = input.facts;
      if (input.audiences !== undefined) changes.items = input.audiences;
      const place = DEFAULT_PLACE.get(kind)!;
      await tx
        .insert(websiteBlocks)
        .values({ kind, position: place.position, enabled: place.enabled, ...changes, createdBy: c.var.userId, updatedBy: c.var.userId })
        .onConflictDoUpdate({ target: [websiteBlocks.tenantId, websiteBlocks.kind], set: { ...changes, updatedAt: new Date(), updatedBy: c.var.userId } });
      // Which fields changed, not the words: the log is read by more people than the settings.
      await tx.insert(auditEvents).values(audit(c, "update", "website_block", null, null, { kind, fields: Object.keys(input) }));
      return blocksOf(tx);
    });
    return c.json({ blocks });
  });

  return r;
}
