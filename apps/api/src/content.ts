// CONTENT-01 to CONTENT-08: news and library. Owner and Operations (and BCBAs,
// when the agency allows it) write items; everyone else reads the live items
// addressed to their role and region. The audience is checked here, in the
// query, never by a screen. Every save adds a version; opening an item records
// the version read, and a confirmation is written to the audit log.
// Agency-wide only: an item is never linked to a client, and a save warns when
// the text looks like a client's name or ID.
import { randomUUID } from "node:crypto";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { sql } from "drizzle-orm";
import { auditEvents, notifications, withTenant, type Db, type Tx } from "@tendline/db";
import { contentMediaKey, type StorageAdapter } from "@tendline/adapter-storage";
import {
  CONTENT_AUDIENCES,
  CONTENT_BLOCK_KINDS,
  CONTENT_CONFIRM_VIEWS,
  CONTENT_KINDS,
  CONTENT_LIMITS,
  CONTENT_MEDIA_LIMITS,
  CONTENT_TODAY_MAX,
  CONTENT_VIEWS,
  LANG_HEADER,
  readMinutesOf,
  roleCan,
  type ContentAudience,
  type ContentBlock,
  type ContentCard,
  type ContentConfirmations,
  type ContentConfirmView,
  type ContentDetail,
  type ContentRelated,
  type ContentDraft,
  type ContentInput,
  type ContentKind,
  type ContentLanguage,
  type ContentList,
  type ContentReach,
  type ContentRow,
  type ContentSaved,
  type ContentStatus,
  type ContentPage,
  type ContentSummary,
  type ContentToday,
  type ContentView,
  type ContentWarning,
  type LocalTime,
  type StaffRole,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { attachMedia, isMediaKind, mediaOf, mediaOut, prepareMedia, sendMedia, type MediaRow } from "./content-media.ts";
import { agencyRules } from "./holidays.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { Invalid } from "./parse.ts";
import { atTime, dayOf, local, split } from "./time.ts";

const NOT_FOUND = "No item with that ID";
/** An announcement ends at the start of the day after its last day, on the agency clock. */
const endsAt = (endsOn: string | null) => (endsOn ? sql`((${endsOn}::date + 1)::timestamp at time zone current_setting('TimeZone'))` : sql`null`);
const textArray = (xs: readonly string[]) => `{${xs.map((x) => `"${x.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`).join(",")}}`;

/** Live: published, its time has come, not past its end, not taken down. */
export const liveSql = (i: string) =>
  sql.raw(`(${i}.live_version is not null and ${i}.archived_at is null and ${i}.publish_at <= now() and (${i}.ends_at is null or ${i}.ends_at > now()))`);

const statusSql = (i: string) =>
  sql.raw(`(case when ${i}.archived_at is not null then 'archived' when ${i}.live_version is null then 'draft' when ${i}.publish_at > now() then 'scheduled'
    when ${i}.ends_at is not null and ${i}.ends_at <= now() then 'ended' else 'live' end)`);

/** The item goes to someone with these roles in this region. */
const addressedSql = (i: string, roles: readonly string[], region: string | null) =>
  sql`(${sql.raw(i)}.audience && ${textArray(roles)}::text[] and (cardinality(${sql.raw(i)}.regions) = 0 or ${region}::text = any(${sql.raw(i)}.regions)))`;

/** The staff an item goes to: active, with a role in the audience, in one of its regions. */
const audienceStaffSql = (i: string) =>
  sql.raw(`(s.active and s.roles::text[] && ${i}.audience and (cardinality(${i}.regions) = 0 or s.region = any(${i}.regions)))`);

/** The first lines of text, without marks, for a card. */
export function summaryOf(body: ContentBlock[]): string {
  const first = body.find((b) => b.kind === "text") ?? body.find((b) => b.kind === "list");
  const text = !first ? "" : first.kind === "list" ? first.items.join(" · ") : "text" in first ? first.text : "";
  const plain = text.replaceAll("**", "").replace(/\s+/g, " ").trim();
  return plain.length > 180 ? `${plain.slice(0, 177).trimEnd()}…` : plain;
}

/** The language a reader asked for: ?lang=, else the app's header. */
export const askedLang = (c: Context): ContentLanguage => {
  const q = c.req.query("lang") ?? c.req.header(LANG_HEADER);
  return q === "es" ? "es" : "en";
};

/** A version's words in the asked language, or English with a note (CONTENT-06). */
export function wordsIn(lang: ContentLanguage, v: { title_en: string; title_es: string | null; body_en: ContentBlock[]; body_es: ContentBlock[] | null }) {
  if (lang === "es" && v.title_es && v.body_es) return { lang: "es" as const, fallback: false, title: v.title_es, body: v.body_es };
  return { lang: "en" as const, fallback: lang === "es", title: v.title_en, body: v.body_en };
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

export const asObj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export function cleanText(v: unknown, max: number, what: string): string {
  if (typeof v !== "string" || !v.trim()) throw new Invalid(`${what} is empty`);
  const t = v.replace(/\r\n?/g, "\n").trim();
  if (t.length > max) throw new Invalid(`${what} is longer than ${max} characters`);
  return t;
}

const LINK = /^(https?:\/\/[^\s]+|mailto:[^\s@]+@[^\s@]+|tel:\+?[0-9 ()-]{3,20}|\/[^\s]*)$/i;

/** The blocks of an item, or of a written lesson (LMS-05), as sent by a screen. */
export function parseBlocks(raw: unknown, lang: string): ContentBlock[] {
  if (!Array.isArray(raw) || !raw.length) throw new Invalid(`Write the ${lang} text`);
  if (raw.length > CONTENT_LIMITS.blocks) throw new Invalid(`The ${lang} text holds at most ${CONTENT_LIMITS.blocks} blocks`);
  return raw.map((x, n): ContentBlock => {
    const b = asObj(x);
    const at = `${lang} block ${n + 1}`;
    if (!CONTENT_BLOCK_KINDS.includes(b.kind as ContentBlock["kind"])) throw new Invalid(`Choose what ${at} is`);
    switch (b.kind) {
      case "heading":
        return { kind: "heading", text: cleanText(b.text, CONTENT_LIMITS.title, `The ${at} heading`) };
      case "list": {
        const items = Array.isArray(b.items) ? b.items.filter((i) => typeof i === "string" && i.trim()) : [];
        if (!items.length) throw new Invalid(`The ${at} list is empty`);
        if (items.length > CONTENT_LIMITS.listItems) throw new Invalid(`A list holds at most ${CONTENT_LIMITS.listItems} items`);
        return { kind: "list", items: items.map((i) => cleanText(i, 500, `A ${at} list item`)) };
      }
      case "link": {
        const href = cleanText(b.href, 500, `The ${at} address`);
        if (!LINK.test(href)) throw new Invalid(`The ${at} address must start with https://, mailto:, tel: or /`);
        return { kind: "link", text: cleanText(b.text, 200, `The ${at} link words`), href };
      }
      // The stored facts (size, name) are filled in from the upload by attachMedia.
      case "image": {
        if (typeof b.mediaId !== "string" || !UUID.test(b.mediaId)) throw new Invalid(`Upload the ${at} picture`);
        return { kind: "image", mediaId: b.mediaId, alt: cleanText(b.alt, CONTENT_LIMITS.alt, `The ${at} picture's description`), width: 0, height: 0 };
      }
      case "file": {
        if (typeof b.mediaId !== "string" || !UUID.test(b.mediaId)) throw new Invalid(`Upload the ${at} file`);
        return { kind: "file", mediaId: b.mediaId, text: cleanText(b.text, 200, `The ${at} link words`), name: "", bytes: 0 };
      }
      default:
        return { kind: "text", text: cleanText(b.text, CONTENT_LIMITS.text, `The ${at} text`) };
    }
  });
}

export function parseContentInput(raw: unknown): ContentInput {
  const b = asObj(raw);
  if (!CONTENT_KINDS.includes(b.kind as ContentKind)) throw new Invalid("Choose announcement or library article");
  const kind = b.kind as ContentKind;
  const audience = Array.isArray(b.audience) ? [...new Set(b.audience)] : [];
  if (!audience.length) throw new Invalid("Choose who sees it");
  if (!audience.every((a) => CONTENT_AUDIENCES.includes(a as ContentAudience))) throw new Invalid("Choose who sees it from the list");
  const regions = Array.isArray(b.regions) ? [...new Set(b.regions.filter((r): r is string => typeof r === "string" && !!r.trim()).map((r) => r.trim()))] : [];
  if (regions.length > CONTENT_LIMITS.regions || regions.some((r) => r.length > 60)) throw new Invalid("Choose fewer regions");
  const requireConfirm = b.requireConfirm === true;
  if (requireConfirm && audience.includes("public")) throw new Invalid("The public website can't ask for a confirmation. Take off Public website, or don't require one");
  let endsOn: string | null = null;
  if (kind === "announcement") {
    if (typeof b.endsOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.endsOn) || Number.isNaN(Date.parse(b.endsOn))) throw new Invalid("Choose the announcement's last day");
    endsOn = b.endsOn;
  }
  const title = asObj(b.title);
  const body = asObj(b.body);
  const titleEs = typeof title.es === "string" && title.es.trim() ? cleanText(title.es, CONTENT_LIMITS.title, "The Spanish title") : null;
  const hasEsBody = Array.isArray(body.es) && body.es.length > 0;
  if (!!titleEs !== hasEsBody) throw new Invalid("Write both the Spanish title and the Spanish text, or leave both empty");
  return {
    kind,
    audience: audience as ContentAudience[],
    regions,
    pinned: b.pinned === true,
    requireConfirm,
    endsOn,
    title: { en: cleanText(title.en, CONTENT_LIMITS.title, "The title"), es: titleEs },
    body: { en: parseBlocks(body.en, "English"), es: hasEsBody ? parseBlocks(body.es, "Spanish") : null },
  };
}

/** Every word in these blocks, a picture's description too. */
export const wordsOf = (blocks: ContentBlock[]): string[] => blocks.flatMap((b) => (b.kind === "list" ? b.items : b.kind === "image" ? [b.alt] : [b.text]));

/** CONTENT-07: text that looks like a client's name or a UCI. RLS limits the clients to those the author may see. */
export async function clientWarnings(tx: Tx, texts: readonly string[]): Promise<ContentWarning[]> {
  const words = texts.join("\n").replaceAll("**", "");
  const lower = ` ${words.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  const out: ContentWarning[] = [];
  const seen = new Set<string>();
  const add = (w: ContentWarning) => {
    if (seen.has(w.kind + w.text) || out.length >= 5) return;
    seen.add(w.kind + w.text);
    out.push(w);
  };
  const rows = await tx.execute<{ first: string; last: string; preferred: string | null; uci: string | null }>(
    sql`select first_name as first, last_name as last, preferred_name as preferred, uci from app.clients`,
  );
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  for (const r of rows) {
    for (const first of [r.first, r.preferred].filter((x): x is string => !!x)) {
      const full = norm(`${first} ${r.last}`);
      if (full.includes(" ") && lower.includes(` ${full} `)) add({ kind: "name", text: `${first} ${r.last}` });
    }
    if (r.uci && lower.includes(` ${norm(r.uci)} `)) add({ kind: "id", text: r.uci });
  }
  for (const m of words.matchAll(/\b\d{7,10}\b/g)) add({ kind: "id", text: m[0] });
  return out;
}

const itemWords = (x: ContentInput) => [x.title.en, x.title.es ?? "", ...wordsOf(x.body.en), ...wordsOf(x.body.es ?? [])];

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

type ItemRow = {
  id: string;
  kind: ContentKind;
  audience: ContentAudience[];
  regions: string[];
  pinned: boolean;
  require_confirm: boolean;
  version: number;
  live_version: number | null;
  publish_at: string | null;
  ends_on: string | null;
  status: ContentStatus;
  reminded_at: string | null;
  created_by: string | null;
};

const ITEM_COLUMNS = sql`i.id, i.kind, i.audience, i.regions, i.pinned, i.require_confirm, i.version, i.live_version, ${local(sql`i.publish_at`)} as publish_at,
  (i.ends_at - interval '1 day')::date::text as ends_on, ${statusSql("i")} as status, ${local(sql`i.reminded_at`)} as reminded_at, i.created_by`;

export function contentRoutes(db: Db, storage: StorageAdapter) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) =>
    withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  /** CONTENT-08: may this person write and publish? */
  async function publisher(c: Context<Env>, tx: Tx): Promise<boolean> {
    if (roleCan(c.var.roles, "content", "write")) return true;
    return c.var.roles.includes("bcba") && (await agencyRules(tx)).contentBcbaPublish;
  }
  async function myRegion(c: Context<Env>, tx: Tx): Promise<string | null> {
    if (!c.var.userId) return null;
    const [row] = await tx.execute<{ region: string | null }>(sql`select region from app.staff where id = ${c.var.userId}`);
    return row?.region ?? null;
  }
  async function itemOf(tx: Tx, id: string): Promise<ItemRow | null> {
    const [row] = await tx.execute<ItemRow>(sql`select ${ITEM_COLUMNS} from app.content_items i where i.id = ${id}`);
    return row ?? null;
  }
  /** An item this person may read: a publisher reads any; others the live ones addressed to them. */
  async function readable(c: Context<Env>, tx: Tx, id: string): Promise<{ item: ItemRow; canEdit: boolean } | null> {
    if (!UUID.test(id)) return null;
    const item = await itemOf(tx, id);
    if (!item) return null;
    const canEdit = await publisher(c, tx);
    if (canEdit) return { item, canEdit };
    const [ok] = await tx.execute<{ ok: boolean }>(
      sql`select ${liveSql("i")} and ${addressedSql("i", c.var.roles, await myRegion(c, tx))} as ok from app.content_items i where i.id = ${id}`,
    );
    return ok?.ok ? { item, canEdit } : null;
  }
  /**
   * CONTENT-01: other live items of the same kind this person can open, the
   * ones sent to the most of the same audiences first, then the newest.
   */
  async function relatedTo(c: Context<Env>, tx: Tx, item: ItemRow, lang: ContentLanguage): Promise<ContentRelated[]> {
    const scope = (await publisher(c, tx)) ? liveSql("i") : sql`${liveSql("i")} and ${addressedSql("i", c.var.roles, await myRegion(c, tx))}`;
    const rows = await tx.execute<{ id: string; title_en: string; title_es: string | null; publish_at: string | null }>(sql`
      select i.id, v.title_en, v.title_es, ${local(sql`i.publish_at`)} as publish_at
      from app.content_items i
      join app.content_versions v on v.item_id = i.id and v.version = i.live_version
      cross join app.content_items me
      where me.id = ${item.id} and i.id <> me.id and i.kind = me.kind and ${scope}
      order by cardinality(array(select unnest(i.audience) intersect select unnest(me.audience))) desc, i.publish_at desc, i.id
      limit 3`);
    return rows.map((x) => ({ id: x.id, title: lang === "es" && x.title_es ? x.title_es : x.title_en, publishAt: split(x.publish_at) }));
  }

  async function versionOf(tx: Tx, id: string, version: number) {
    const [v] = await tx.execute<{ title_en: string; title_es: string | null; body_en: ContentBlock[]; body_es: ContentBlock[] | null; on: string }>(
      sql`select title_en, title_es, body_en, body_es, ${dayOf(sql`created_at`)} as on from app.content_versions where item_id = ${id} and version = ${version}`,
    );
    return v!;
  }

  // GET /content?view=&audience=
  r.get("/content", async (c) => {
    const view = (CONTENT_VIEWS as readonly string[]).includes(c.req.query("view") ?? "") ? (c.req.query("view") as ContentView) : "all";
    const audienceQ = c.req.query("audience");
    const audience = CONTENT_AUDIENCES.includes(audienceQ as ContentAudience) ? (audienceQ as ContentAudience) : null;
    const lang = askedLang(c);
    const body = await inTenant(c, async (tx): Promise<ContentList> => {
      const canPublish = await publisher(c, tx);
      const me = c.var.userId;
      const scope = canPublish ? sql`true` : sql`${liveSql("i")} and ${addressedSql("i", c.var.roles, await myRegion(c, tx))}`;
      const rows = await tx.execute<ItemRow & { title_en: string; title_es: string | null; spanish: boolean; confirmed: number; sent_to: number; read_version: number | null; confirmed_at: string | null }>(sql`
        select ${ITEM_COLUMNS}, v.title_en, v.title_es, v.title_es is not null as spanish,
          (select count(*)::int from app.staff s join app.content_reads cr on cr.staff_id = s.id and cr.item_id = i.id
             where ${audienceStaffSql("i")} and cr.confirmed_version = i.live_version) as confirmed,
          (select count(*)::int from app.staff s where ${audienceStaffSql("i")}) as sent_to,
          mr.read_version, case when mr.confirmed_version = i.live_version then mr.confirmed_at::text end as confirmed_at
        from app.content_items i
        join app.content_versions v on v.item_id = i.id and v.version = coalesce(i.live_version, i.version)
        left join app.content_reads mr on mr.item_id = i.id and mr.staff_id = ${me}
        where ${scope}
        order by (i.archived_at is not null), coalesce(i.publish_at, i.updated_at) desc, i.id`);
      const counts: Record<ContentView, number> = { all: 0, announcement: 0, article: 0, draft: 0 };
      const items: ContentRow[] = [];
      for (const x of rows) {
        if (audience && !x.audience.includes(audience)) continue;
        counts.all++;
        counts[x.kind]++;
        if (x.status === "draft") counts.draft++;
        if (view === "draft" ? x.status !== "draft" : view !== "all" && x.kind !== view) continue;
        const live = x.live_version !== null;
        items.push({
          id: x.id,
          kind: x.kind,
          title: lang === "es" && x.title_es ? x.title_es : x.title_en,
          audience: x.audience,
          regions: x.regions,
          status: x.status,
          pinned: x.pinned,
          requireConfirm: x.require_confirm,
          publishAt: split(x.publish_at),
          endsOn: x.ends_on,
          liveVersion: x.live_version,
          spanish: x.spanish,
          confirmed: canPublish && live && x.require_confirm ? x.confirmed : null,
          sentTo: canPublish && live ? x.sent_to : null,
          unread: live && x.read_version === null,
          confirmedByMe: x.confirmed_at !== null,
          updated: live && x.read_version !== null && x.read_version < x.live_version!,
        });
      }
      return { canPublish, counts, items };
    });
    return c.json(body);
  });

  // GET /content/reach?audience=a,b&regions=x,y: how many staff an audience reaches.
  r.get("/content/reach", async (c) => {
    const audience = (c.req.query("audience") ?? "").split(",").filter((a) => CONTENT_AUDIENCES.includes(a as ContentAudience));
    const regions = (c.req.query("regions") ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, CONTENT_LIMITS.regions);
    const body = await inTenant(c, async (tx): Promise<ContentReach> => {
      if (!(await publisher(c, tx))) throw new Forbidden();
      const [n] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.staff s
        where s.active and s.roles::text[] && ${textArray(audience)}::text[] and (${regions.length === 0}::boolean or s.region = any(${textArray(regions)}::text[]))`);
      const list = await tx.execute<{ region: string }>(sql`select distinct region from app.staff where active and region is not null order by region`);
      return { staff: n!.n, regions: list.map((x) => x.region) };
    });
    return c.json(body);
  });

  // GET /content/:id: one item to read. Opening a live item records the version read.
  r.get("/content/:id", async (c) => {
    const id = c.req.param("id");
    const lang = askedLang(c);
    const body = await inTenant(c, async (tx): Promise<ContentDetail | null> => {
      const found = await readable(c, tx, id);
      if (!found) return null;
      const { item, canEdit } = found;
      const shown = item.live_version ?? item.version;
      const v = await versionOf(tx, id, shown);
      const words = wordsIn(lang, v);
      const me = c.var.userId;
      let mine: { read_version: number; confirmed_version: number | null; confirmed_at: string | null } | undefined;
      if (me) {
        [mine] = await tx.execute<{ read_version: number; confirmed_version: number | null; confirmed_at: string | null }>(
          sql`select read_version, confirmed_version, ${local(sql`confirmed_at`)} as confirmed_at from app.content_reads where item_id = ${id} and staff_id = ${me}`,
        );
        if (item.status === "live") {
          await tx.execute(sql`insert into app.content_reads (item_id, staff_id, read_version) values (${id}, ${me}, ${item.live_version})
            on conflict (tenant_id, item_id, staff_id) do update set read_version = excluded.read_version, read_at = now()`);
        }
      }
      const [author] = item.created_by
        ? await tx.execute<{ roles: StaffRole[] }>(sql`select roles::text[] as roles from app.staff where id = ${item.created_by}`)
        : [];
      const addressedToMe = async () => {
        const region = await myRegion(c, tx);
        return item.audience.some((a) => c.var.roles.includes(a as StaffRole)) && (item.regions.length === 0 || (region !== null && item.regions.includes(region)));
      };
      const authorRole = (["owner", "operations", "bcba"] as const).find((x) => author?.roles.includes(x)) ?? null;
      // CONTENT-04: the counts behind "7 of 10 confirmed", for those who edit it, the same as the list's.
      const [reach] =
        canEdit && item.live_version !== null
          ? await tx.execute<{ confirmed: number; sent_to: number }>(sql`
              select (select count(*)::int from app.staff s join app.content_reads cr on cr.staff_id = s.id and cr.item_id = i.id
                        where ${audienceStaffSql("i")} and cr.confirmed_version = i.live_version) as confirmed,
                     (select count(*)::int from app.staff s where ${audienceStaffSql("i")}) as sent_to
              from app.content_items i where i.id = ${id}`)
          : [];
      return {
        id,
        kind: item.kind,
        ...words,
        hasSpanish: !!v.title_es,
        audience: item.audience,
        regions: item.regions,
        pinned: item.pinned,
        requireConfirm: item.require_confirm,
        status: item.status,
        publishAt: split(item.publish_at),
        endsOn: item.ends_on,
        liveVersion: item.live_version,
        versionOn: v.on,
        authorRole,
        canEdit,
        addressedToMe: await addressedToMe(),
        confirmedAt: split(mine?.confirmed_at ?? null),
        confirmedVersion: mine?.confirmed_version ?? null,
        sentTo: reach ? reach.sent_to : null,
        confirmed: reach && item.require_confirm ? reach.confirmed : null,
        updated: !!mine && item.live_version !== null && mine.read_version < item.live_version,
        related: await relatedTo(c, tx, item, lang),
      };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // CONTENT-05: a picture or PDF of an item, for anyone who may open the item.
  r.get("/content/:id/media/:mediaId", async (c) => {
    const id = c.req.param("id");
    const row = await inTenant(c, async (tx): Promise<MediaRow | null> => ((await readable(c, tx, id)) ? mediaOf(tx, id, c.req.param("mediaId")) : null));
    return row ? sendMedia(c, storage, row, "private") : fail(c, 404, "NOT_FOUND", "No picture or file with that ID");
  });

  // CONTENT-05: upload a picture or a PDF to put in the item. Multipart: kind ("image" or "file") and file.
  r.post(
    "/content/:id/media",
    bodyLimit({ maxSize: CONTENT_MEDIA_LIMITS.fileBytes + 64 * 1024, onError: (c) => fail(c, 400, "TOO_LARGE", "A file must be 20 MB or smaller") }),
    async (c) => {
      const id = c.req.param("id");
      if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
      const form = await c.req.parseBody().catch(() => null);
      if (!isMediaKind(form?.kind)) throw new Invalid("Choose a picture or a file");
      const file = form.file;
      if (!(file instanceof File) || file.size === 0) throw new Invalid(form.kind === "image" ? "Choose a picture to upload" : "Choose a file to upload");
      const kind = form.kind;
      const state = async (tx: Tx) => {
        if (!(await publisher(c, tx))) throw new Forbidden();
        const item = await itemOf(tx, id);
        return !item ? ("missing" as const) : item.status === "archived" ? ("archived" as const) : null;
      };
      // Check first, then read the picture outside any transaction: decoding it takes a moment.
      const refused = await inTenant(c, state);
      if (refused === "missing") return fail(c, 404, "NOT_FOUND", NOT_FOUND);
      if (refused === "archived") return fail(c, 409, "ARCHIVED", "This item was taken down");
      const ready = await prepareMedia(kind, file);
      const out = await inTenant(c, async (tx) => {
        const now = await state(tx);
        if (now) return now;
        const mediaId = randomUUID();
        const blobKey = contentMediaKey(c.var.tenantId, id, mediaId);
        // The file first: a row never points at a file that is not there.
        await storage.put(blobKey, ready.bytes, ready.contentType);
        const [m] = await tx.execute<MediaRow>(sql`
          insert into app.content_media (id, item_id, kind, name, content_type, size_bytes, sha256, width, height, blob_key, created_by)
          values (${mediaId}, ${id}, ${kind}, ${ready.name}, ${ready.contentType}, ${ready.bytes.byteLength}, ${ready.sha256}, ${ready.width}, ${ready.height}, ${blobKey}, ${c.var.userId})
          returning id, item_id, kind, name, content_type, size_bytes, width, height, blob_key`);
        await tx.insert(auditEvents).values(audit(c, "update", "content", id, null, { media: kind, contentType: ready.contentType, sizeBytes: ready.bytes.byteLength }));
        return mediaOut(m!);
      });
      if (out === "missing") return fail(c, 404, "NOT_FOUND", NOT_FOUND);
      if (out === "archived") return fail(c, 409, "ARCHIVED", "This item was taken down");
      return c.json(out, 201);
    },
  );

  // POST /content/:id/confirm (CONTENT-04): the reader confirms the live version. Written to the audit log.
  r.post("/content/:id/confirm", async (c) => {
    const id = c.req.param("id");
    const me = c.var.userId;
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const out = await inTenant(c, async (tx) => {
      const region = await myRegion(c, tx);
      const [row] = await tx.execute<{ live_version: number; require_confirm: boolean }>(
        sql`select i.live_version, i.require_confirm from app.content_items i where i.id = ${id} and ${liveSql("i")} and ${addressedSql("i", c.var.roles, region)}`,
      );
      if (!row) return "missing" as const;
      if (!row.require_confirm) return "not_required" as const;
      await tx.execute(sql`insert into app.content_reads (item_id, staff_id, read_version, confirmed_version, confirmed_at)
        values (${id}, ${me}, ${row.live_version}, ${row.live_version}, now())
        on conflict (tenant_id, item_id, staff_id) do update set read_version = excluded.read_version, read_at = now(),
          confirmed_version = excluded.confirmed_version, confirmed_at = excluded.confirmed_at`);
      await tx.insert(auditEvents).values(audit(c, "sign", "content", id, null, { version: row.live_version }));
      const [m] = await tx.execute<{ at: string }>(sql`select ${local(sql`confirmed_at`)} as at from app.content_reads where item_id = ${id} and staff_id = ${me}`);
      return { confirmedAt: split(m!.at), confirmedVersion: row.live_version };
    });
    if (out === "missing") return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (out === "not_required") return fail(c, 409, "NOT_REQUIRED", "This item doesn't ask for a confirmation");
    return c.json(out);
  });

  // GET /content/:id/edit: the latest words in both languages, and the versions.
  r.get("/content/:id/edit", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx): Promise<ContentDraft | null> => {
      if (!(await publisher(c, tx))) throw new Forbidden();
      const item = await itemOf(tx, id);
      if (!item) return null;
      const v = await versionOf(tx, id, item.version);
      const versions = await tx.execute<{ version: number; at: string; by: string | null }>(sql`
        select cv.version, ${local(sql`cv.created_at`)} as at, s.name as by from app.content_versions cv left join app.staff s on s.id = cv.created_by
        where cv.item_id = ${id} order by cv.version desc limit 50`);
      return {
        id,
        kind: item.kind,
        audience: item.audience,
        regions: item.regions,
        pinned: item.pinned,
        requireConfirm: item.require_confirm,
        endsOn: item.ends_on,
        title: { en: v.title_en, es: v.title_es },
        body: { en: v.body_en, es: v.body_es },
        version: item.version,
        liveVersion: item.live_version,
        status: item.status,
        publishAt: split(item.publish_at),
        versions: versions.map((x) => ({ version: x.version, at: split(x.at)!, by: x.by })),
        unpublished: item.live_version !== null && item.version > item.live_version,
        remindedAt: split(item.reminded_at),
      };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });


  // POST /content: a new draft, version 1.
  r.post("/content", async (c) => {
    const parsed = parseContentInput(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx): Promise<ContentSaved> => {
      if (!(await publisher(c, tx))) throw new Forbidden();
      const input = await attachMedia(tx, null, parsed);
      const id = await insertDraft(tx, input, c.var.userId);
      await tx.insert(auditEvents).values(audit(c, "create", "content", id, null, { kind: input.kind, version: 1 }));
      return { id, version: 1, warnings: await clientWarnings(tx, itemWords(input)) };
    });
    return c.json(body, 201);
  });

  // PUT /content/:id: save. Changed words add a version; the settings change in place.
  r.put("/content/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const parsed = parseContentInput(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx): Promise<ContentSaved | "missing" | "archived"> => {
      if (!(await publisher(c, tx))) throw new Forbidden();
      const item = await itemOf(tx, id);
      if (!item) return "missing";
      const input = await attachMedia(tx, id, parsed);
      if (item.status === "archived") return "archived";
      if (item.live_version !== null && input.kind === "announcement" && input.endsOn! < (await todayOf(tx))) throw new Invalid("The last day can't be before today");
      const v = await versionOf(tx, id, item.version);
      const same =
        v.title_en === input.title.en &&
        v.title_es === input.title.es &&
        JSON.stringify(v.body_en) === JSON.stringify(input.body.en) &&
        JSON.stringify(v.body_es) === JSON.stringify(input.body.es);
      const version = same ? item.version : item.version + 1;
      await tx.execute(sql`update app.content_items set kind = ${input.kind}, audience = ${textArray(input.audience)}::text[], regions = ${textArray(input.regions)}::text[],
        pinned = ${input.pinned}, require_confirm = ${input.requireConfirm}, ends_at = ${endsAt(input.endsOn)}, version = ${version},
        updated_at = now(), updated_by = ${c.var.userId} where id = ${id}`);
      if (!same) await insertVersion(tx, id, version, input, c.var.userId);
      await tx.insert(auditEvents).values(audit(c, "update", "content", id, null, { version, words: !same }));
      return { id, version, warnings: await clientWarnings(tx, itemWords(input)) };
    });
    if (body === "missing") return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (body === "archived") return fail(c, 409, "ARCHIVED", "This item was taken down. Make a new one instead");
    return c.json(body);
  });

  // POST /content/:id/publish { at }: the latest version goes live now, or at a time on the reader's clock.
  r.post("/content/:id/publish", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const raw = asObj(await c.req.json().catch(() => null));
    const atIn = asObj(raw.at);
    const at: LocalTime | null =
      typeof atIn.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(atIn.day) && typeof atIn.time === "string" && /^\d{2}:\d{2}$/.test(atIn.time)
        ? { day: atIn.day, time: atIn.time }
        : null;
    if (raw.at && !at) throw new Invalid("Choose the day and time to publish");
    const out = await inTenant(c, async (tx) => {
      if (!(await publisher(c, tx))) throw new Forbidden();
      const item = await itemOf(tx, id);
      if (!item) return "missing" as const;
      if (item.status === "archived") return "archived" as const;
      const when = at ? atTime(at) : sql`now()`;
      const [check] = await tx.execute<{ past: boolean; ends_first: boolean }>(sql`
        select ${when} < now() - interval '5 minutes' as past, (i.ends_at is not null and i.ends_at <= greatest(${when}, now())) as ends_first
        from app.content_items i where i.id = ${id}`);
      if (at && check!.past) throw new Invalid("Choose a time from now on");
      if (check!.ends_first) throw new Invalid("The announcement's last day is before it would go out. Change the last day first");
      // A live item keeps the day it first went out; its new version just replaces the old one.
      await tx.execute(sql`update app.content_items set live_version = version,
        publish_at = case when ${item.status === "live" && !at}::boolean then publish_at else ${when} end,
        updated_at = now(), updated_by = ${c.var.userId} where id = ${id}`);
      await tx.insert(auditEvents).values(audit(c, "update", "content", id, null, { published: item.version, scheduled: !!at }));
      return "ok" as const;
    });
    if (out === "missing") return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (out === "archived") return fail(c, 409, "ARCHIVED", "This item was taken down");
    return c.json({ ok: true });
  });

  // POST /content/:id/archive: take it down. It stays in the list as taken down.
  r.post("/content/:id/archive", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const ok = await inTenant(c, async (tx) => {
      if (!(await publisher(c, tx))) throw new Forbidden();
      const rows = await tx.execute(sql`update app.content_items set archived_at = now(), updated_at = now(), updated_by = ${c.var.userId}
        where id = ${id} and archived_at is null returning id`);
      if (rows.length) await tx.insert(auditEvents).values(audit(c, "update", "content", id, null, { archived: true }));
      return rows.length > 0;
    });
    return ok ? c.json({ ok: true }) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  /** CONTENT-04: contacts who confirmed the live version in the portal; client scope narrows it to the reader's clients. */
  async function familiesConfirmed(tx: Tx, id: string, version: number): Promise<number> {
    const [n] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.content_contact_reads where item_id = ${id} and confirmed_version = ${version}`);
    return n!.n;
  }

  async function confirmationsOf(c: Context<Env>, tx: Tx, id: string, view: ContentConfirmView, region: string | null): Promise<ContentConfirmations | null> {
    const item = await itemOf(tx, id);
    if (!item || item.live_version === null) return null;
    const v = await versionOf(tx, id, item.live_version);
    const people = await tx.execute<{ id: string; name: string; roles: StaffRole[]; region: string | null; spanish: boolean; confirmed_at: string | null; opened_at: string | null }>(sql`
      select s.id, s.name, s.roles::text[] as roles, s.region, 'es' = any(s.languages::text[]) as spanish,
        case when cr.confirmed_version = i.live_version then ${local(sql`cr.confirmed_at`)} end as confirmed_at, ${local(sql`cr.first_read_at`)} as opened_at
      from app.content_items i join app.staff s on ${audienceStaffSql("i")}
      left join app.content_reads cr on cr.item_id = i.id and cr.staff_id = s.id
      where i.id = ${id}
      order by (cr.confirmed_version is not distinct from i.live_version), s.name`);
    const isDone = (p: (typeof people)[number]) => (item.require_confirm ? p.confirmed_at !== null : p.opened_at !== null);
    const inRegion = people.filter((p) => !region || p.region === region);
    const counts: Record<ContentConfirmView, number> = { all: inRegion.length, confirmed: inRegion.filter(isDone).length, not_yet: inRegion.filter((p) => !isDone(p)).length };
    return {
      id,
      title: wordsIn(askedLang(c), v).title,
      liveVersion: item.live_version,
      versionOn: v.on,
      sentTo: people.length,
      confirmed: people.filter(isDone).length,
      opened: people.filter((p) => !isDone(p) && p.opened_at !== null).length,
      notOpened: people.filter((p) => p.opened_at === null).length,
      counts,
      regions: [...new Set(people.map((p) => p.region).filter((x): x is string => !!x))].sort(),
      remindedAt: split(item.reminded_at),
      families: item.require_confirm && item.audience.some((a) => a === "family" || a === "facility") ? await familiesConfirmed(tx, id, item.live_version) : null,
      people: inRegion
        .filter((p) => view === "all" || (view === "confirmed") === isDone(p))
        .map((p) => ({ id: p.id, name: p.name, roles: p.roles, region: p.region, spanish: p.spanish, confirmedAt: item.require_confirm ? split(p.confirmed_at) : null, openedAt: split(p.opened_at) })),
    };
  }

  // GET /content/:id/confirmations?view=&region= (CONTENT-04)
  r.get("/content/:id/confirmations", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const view = (CONTENT_CONFIRM_VIEWS as readonly string[]).includes(c.req.query("view") ?? "") ? (c.req.query("view") as ContentConfirmView) : "not_yet";
    const region = c.req.query("region")?.trim() || null;
    const body = await inTenant(c, async (tx) => {
      if (!(await publisher(c, tx))) throw new Forbidden();
      return confirmationsOf(c, tx, id, view, region);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No published item with that ID");
  });

  // POST /content/:id/remind: one reminder per item, to those who haven't confirmed. The notice names nothing.
  r.post("/content/:id/remind", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const out = await inTenant(c, async (tx) => {
      if (!(await publisher(c, tx))) throw new Forbidden();
      const item = await itemOf(tx, id);
      if (!item || item.status !== "live") return "missing" as const;
      if (!item.require_confirm) return "not_required" as const;
      if (item.reminded_at) return "sent" as const;
      const who = await tx.execute<{ id: string }>(sql`
        select s.id from app.content_items i join app.staff s on ${audienceStaffSql("i")}
        left join app.content_reads cr on cr.item_id = i.id and cr.staff_id = s.id
        where i.id = ${id} and cr.confirmed_version is distinct from i.live_version`);
      if (who.length) {
        await tx
          .insert(notifications)
          .values(who.map((p) => ({ staffId: p.id, kind: "content_reminder" as const, entityId: id, dedupeKey: `content_reminder:${id}` })))
          .onConflictDoNothing();
      }
      await tx.execute(sql`update app.content_items set reminded_at = now() where id = ${id}`);
      await tx.insert(auditEvents).values(audit(c, "update", "content", id, null, { reminded: who.length }));
      return confirmationsOf(c, tx, id, "not_yet", null);
    });
    if (out === "missing" || out === null) return fail(c, 404, "NOT_FOUND", "No published item with that ID");
    if (out === "not_required") return fail(c, 409, "NOT_REQUIRED", "This item doesn't ask for a confirmation");
    if (out === "sent") return fail(c, 409, "ALREADY_REMINDED", "A reminder was already sent for this item");
    return c.json(out);
  });

  // GET /me/content: Today's cards (CONTENT-03). Waiting for a confirmation first, then pinned, then newest.
  r.get("/me/content", async (c) => {
    const me = c.var.userId;
    if (!me) return c.json({ cards: [], more: 0 } satisfies ContentToday);
    const lang = askedLang(c);
    const body = await inTenant(c, async (tx): Promise<ContentToday> => {
      const rows = await tx.execute<{
        id: string;
        kind: ContentKind;
        pinned: boolean;
        require_confirm: boolean;
        updated: boolean;
        on: string;
        title_en: string;
        title_es: string | null;
        body_en: ContentBlock[];
        body_es: ContentBlock[] | null;
      }>(sql`
        select i.id, i.kind, i.pinned, i.require_confirm, (cr.id is not null and cr.read_version < i.live_version) as updated,
          ${dayOf(sql`i.publish_at`)} as on, v.title_en, v.title_es, v.body_en, v.body_es
        from app.content_items i
        join app.content_versions v on v.item_id = i.id and v.version = i.live_version
        left join app.content_reads cr on cr.item_id = i.id and cr.staff_id = ${me}
        where ${waitingSql(c.var.roles, await myRegion(c, tx))}
        order by (i.require_confirm and cr.confirmed_version is distinct from i.live_version) desc, i.pinned desc, i.publish_at desc, i.id`);
      const cards = rows.slice(0, CONTENT_TODAY_MAX).map((x): ContentCard => {
        const w = wordsIn(lang, x);
        return { id: x.id, kind: x.kind, title: w.title, summary: summaryOf(w.body), requireConfirm: x.require_confirm, pinned: x.pinned, updated: x.updated, publishedOn: x.on };
      });
      return { cards, more: Math.max(0, rows.length - cards.length) };
    });
    return c.json(body);
  });

  return r;
}

/**
 * CONTENT-03: what waits for a reader: a required item not confirmed, an announcement not opened,
 * and an item changed since they read it. Needs "i" (the item) and "cr" (their read row).
 */
const waitingSql = (roles: readonly string[], region: string | null) => sql`${liveSql("i")} and ${addressedSql("i", roles, region)}
  and ((i.require_confirm and cr.confirmed_version is distinct from i.live_version) or (i.kind = 'announcement' and cr.id is null) or (cr.id is not null and cr.read_version < i.live_version))`;

/** The sidebar badge: how many items wait for this person. */
export async function newsWaiting(tx: Tx, me: string, roles: readonly string[]): Promise<number> {
  const [s] = await tx.execute<{ region: string | null }>(sql`select region from app.staff where id = ${me}`);
  const [n] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.content_items i
    left join app.content_reads cr on cr.item_id = i.id and cr.staff_id = ${me}
    where ${waitingSql(roles, s?.region ?? null)}`);
  return n!.n;
}

async function todayOf(tx: Tx): Promise<string> {
  const [t] = await tx.execute<{ d: string }>(sql`select current_date::text as d`);
  return t!.d;
}

/** A new draft item with its first version (CONTENT-01; CONTENT-10 makes one from an answer). */
export async function insertDraft(tx: Tx, input: ContentInput, by: string | null): Promise<string> {
  const [row] = await tx.execute<{ id: string }>(sql`
    insert into app.content_items (kind, audience, regions, pinned, require_confirm, ends_at, created_by, updated_by)
    values (${input.kind}, ${textArray(input.audience)}::text[], ${textArray(input.regions)}::text[], ${input.pinned}, ${input.requireConfirm},
      ${endsAt(input.endsOn)}, ${by}, ${by})
    returning id`);
  await insertVersion(tx, row!.id, 1, input, by);
  return row!.id;
}

async function insertVersion(tx: Tx, itemId: string, version: number, input: ContentInput, by: string | null) {
  await tx.execute(sql`insert into app.content_versions (item_id, version, title_en, title_es, body_en, body_es, created_by)
    values (${itemId}, ${version}, ${input.title.en}, ${input.title.es}, ${JSON.stringify(input.body.en)}::jsonb,
      ${input.body.es ? JSON.stringify(input.body.es) : null}::jsonb, ${by})`);
}

/** Thrown when the reader may not write news and library items. */
/** Not this person's to do. The message, when there is one, says who can. */
export class Forbidden extends Error {}

/** A live item for the portal or the website, as a card. */
export function shelfItem(lang: ContentLanguage, x: { id: string; kind: ContentKind; on: string; title_en: string; title_es: string | null; body_en: ContentBlock[]; body_es: ContentBlock[] | null }): ContentSummary {
  const w = wordsIn(lang, x);
  return { id: x.id, kind: x.kind, title: w.title, summary: summaryOf(w.body), readMinutes: readMinutesOf(w.body), publishedOn: x.on, fallback: w.fallback };
}

/** The live items with one of these audiences, newest first, pinned on top. Row-level security narrows the portal's further. */
export async function shelfOf(tx: Tx, audiences: readonly ContentAudience[], lang: ContentLanguage, contactIds?: readonly string[]): Promise<ContentSummary[]> {
  const rows = await tx.execute<{ id: string; kind: ContentKind; on: string; title_en: string; title_es: string | null; body_en: ContentBlock[]; body_es: ContentBlock[] | null; to_confirm: boolean; asker_name: string | null; asker_title: string | null }>(sql`
    select i.id, i.kind, ${dayOf(sql`i.publish_at`)} as on, v.title_en, v.title_es, v.body_en, v.body_es,
      ${contactIds ? sql`i.require_confirm and ${confirmedSql(contactIds)} is distinct from i.live_version` : sql`false`} as to_confirm,
      case when i.require_confirm then a.name end as asker_name, case when i.require_confirm then a.title end as asker_title
    from app.content_items i join app.content_versions v on v.item_id = i.id and v.version = i.live_version
      left join app.staff a on a.id = coalesce(v.created_by, i.created_by)
    where ${liveSql("i")} and i.audience && ${textArray(audiences)}::text[]
    order by i.pinned desc, i.publish_at desc, i.id limit 100`);
  return rows.map((x) => ({ ...shelfItem(lang, x), ...(contactIds ? { toConfirm: x.to_confirm, askedBy: askerOf(x) } : {}) }));
}

const askerOf = (x: { asker_name: string | null; asker_title: string | null }) => (x.asker_name ? { name: x.asker_name, title: x.asker_title ?? "" } : null);

/** CONTENT-04: the newest version any of these contacts confirmed in the portal. Row-level security limits it to the person's own. */
const confirmedSql = (contactIds: readonly string[]) =>
  sql`(select max(r.confirmed_version) from app.content_contact_reads r where r.item_id = i.id and r.contact_id = any(${textArray(contactIds)}::uuid[]))`;

/** One live item with one of these audiences, or null. With contactIds (the portal), whether the person confirmed it. */
export async function pageOf(tx: Tx, id: string, audiences: readonly ContentAudience[], lang: ContentLanguage, contactIds?: readonly string[]): Promise<ContentPage | null> {
  if (!UUID.test(id)) return null;
  const [x] = await tx.execute<{ id: string; kind: ContentKind; on: string; ends_on: string | null; title_en: string; title_es: string | null; body_en: ContentBlock[]; body_es: ContentBlock[] | null; require_confirm: boolean; live_version: number; confirmed_version: number | null; confirmed_on: string | null; asker_name: string | null; asker_title: string | null }>(sql`
    select i.id, i.kind, ${dayOf(sql`i.publish_at`)} as on, (i.ends_at - interval '1 day')::date::text as ends_on, v.title_en, v.title_es, v.body_en, v.body_es,
      i.require_confirm, i.live_version, a.name as asker_name, a.title as asker_title,
      ${contactIds ? confirmedSql(contactIds) : sql`null::int`} as confirmed_version,
      ${contactIds ? sql`(select ${dayOf(sql`max(r.confirmed_at)`)} from app.content_contact_reads r where r.item_id = i.id and r.confirmed_version = i.live_version and r.contact_id = any(${textArray(contactIds)}::uuid[]))` : sql`null::text`} as confirmed_on
    from app.content_items i join app.content_versions v on v.item_id = i.id and v.version = i.live_version
      left join app.staff a on a.id = coalesce(v.created_by, i.created_by)
    where i.id = ${id} and ${liveSql("i")} and i.audience && ${textArray(audiences)}::text[]`);
  if (!x) return null;
  const w = wordsIn(lang, x);
  const page: ContentPage = { id: x.id, kind: x.kind, lang: w.lang, fallback: w.fallback, title: w.title, body: w.body, readMinutes: readMinutesOf(w.body), publishedOn: x.on, endsOn: x.ends_on };
  if (contactIds && x.require_confirm) {
    const current = x.confirmed_version === x.live_version;
    page.confirm = { confirmedOn: current ? x.confirmed_on : null, again: !current && x.confirmed_version !== null, askedBy: askerOf(x) };
  }
  return page;
}

