// CLIENT-04, CLIENT-06, VISIT-02: a client's visit code (a row in cards), the
// QR code kept in the binder at the home (D-113), and the steps their H.E.L.P.
// card prints, which has no QR code. One code works at a time: a new one ends
// the old one in the same transaction, and discharge ends it. The token is random and maps to
// the row only, so the code names no one (no PHI in QR codes). Nothing is ever
// deleted: past codes stay, ended.
import { randomInt } from "node:crypto";
import { Hono, type Context } from "hono";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { auditEvents, cards, clients, plans, withTenant, type Db, type Tx } from "@tendline/db";
import {
  CARD_REPLACE_REASONS,
  type CardEndReason,
  type CardReplaceReason,
  type ClientCardSheet,
  type PlanContent,
  type PlanSectionTemplate,
  type PlanStep,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { Invalid } from "./parse.ts";
import { dayOf } from "./time.ts";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const pick = (n: number) => Array.from({ length: n }, () => BASE32[randomInt(32)]).join("");
const NOT_FOUND = "No individual with that ID";

/** Where this agency's cards point (its card or website address), and the letters before each card's code. */
export interface CardPlace {
  prefix: string;
  /** The origin the QR code opens, or null when the agency has no public address yet. */
  origin: string | null;
}
export type CardPlaceOf = (c: Context<Env>) => Promise<CardPlace>;

/** The agency's letters for card codes: "TK" for T&K. Two to four letters. */
export function cardPrefix(shortName: string | null | undefined, slug: string): string {
  const letters = (shortName ?? "").replace(/[^A-Za-z]/g, "").toUpperCase();
  const from = letters.length >= 2 ? letters : slug.replace(/[^A-Za-z]/g, "").toUpperCase();
  return from.slice(0, 4).padEnd(2, "X");
}

/** Ends the client's working card, if there is one. */
export async function endCard(tx: Tx, clientId: string, reason: CardEndReason) {
  return tx
    .update(cards)
    .set({ deactivatedAt: sql`now()`, deactivatedReason: reason })
    .where(and(eq(cards.clientId, clientId), eq(cards.kind, "qr_card"), isNull(cards.deactivatedAt)))
    .returning({ id: cards.id });
}

/** Issues a new card. End the old one first: the database allows one working card per client. */
export async function issueCard(tx: Tx, clientId: string, prefix: string, by: string | null): Promise<{ id: string; shortCode: string }> {
  for (let i = 0; i < 5; i++) {
    const shortCode = `${prefix}-${pick(4)}`;
    const [taken] = await tx.select({ id: cards.id }).from(cards).where(eq(cards.shortCode, shortCode));
    if (taken) continue;
    // 26 base32 characters: 130 random bits.
    const [row] = await tx.insert(cards).values({ clientId, token: pick(26), shortCode, createdBy: by }).returning({ id: cards.id, shortCode: cards.shortCode });
    return row!;
  }
  throw new Error("no free card code after 5 tries");
}

/** Gives the client a visit code when they have no working one. Null when they have one already. */
export async function ensureCard(tx: Tx, clientId: string, prefix: string, by: string | null) {
  const [live] = await tx
    .select({ id: cards.id })
    .from(cards)
    .where(and(eq(cards.clientId, clientId), eq(cards.kind, "qr_card"), isNull(cards.deactivatedAt)));
  return live ? null : issueCard(tx, clientId, prefix, by);
}

export function cardRoutes(db: Db, placeOf: CardPlaceOf) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  async function sheetOf(tx: Tx, id: string, place: CardPlace): Promise<ClientCardSheet | null> {
    const [client] = await tx.select({ id: clients.id, first: clients.firstName, last: clients.lastName, status: clients.status }).from(clients).where(eq(clients.id, id));
    if (!client) return null;
    const all = await tx
      .select({
        id: cards.id,
        token: cards.token,
        shortCode: cards.shortCode,
        issuedOn: dayOf(cards.issuedAt),
        endedOn: dayOf(cards.deactivatedAt),
        reason: cards.deactivatedReason,
      })
      .from(cards)
      .where(and(eq(cards.clientId, id), eq(cards.kind, "qr_card")))
      .orderBy(desc(cards.issuedAt));
    const live = all.find((x) => !x.reason);
    // The H.E.L.P. steps come from the newest final plan whose template prints steps on the card.
    const finals = await tx
      .select({ title: plans.title, sections: plans.sections, content: plans.content })
      .from(plans)
      .where(and(eq(plans.clientId, id), eq(plans.status, "final")))
      .orderBy(desc(plans.finalAt));
    let help: ClientCardSheet["help"] = null;
    for (const p of finals) {
      const s = (p.sections as PlanSectionTemplate[]).find((x) => x.kind === "steps" && x.onCard);
      if (!s) continue;
      const steps = ((p.content as PlanContent)[s.key] as PlanStep[] | undefined) ?? [];
      help = { planTitle: p.title, steps: steps.slice(0, s.onCard).map((x) => x.title) };
      break;
    }
    return {
      client: { id: client.id, initials: `${client.first.charAt(0)}.${client.last.charAt(0)}.`, status: client.status },
      card: live ? { shortCode: live.shortCode, issuedOn: live.issuedOn ?? "", url: place.origin ? `${place.origin}/c/${live.token}` : null } : null,
      help,
      past: all
        .filter((x) => x.reason)
        .map((x) => ({ shortCode: x.shortCode, issuedOn: x.issuedOn ?? "", endedOn: x.endedOn ?? "", reason: x.reason as CardEndReason })),
    };
  }

  // CLIENT-04: the card to print. Opening it is audited: it holds the code that checks visits in.
  r.get("/clients/:id/card", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const place = await placeOf(c);
    const sheet = await inTenant(c, async (tx) => {
      const s = await sheetOf(tx, id, place);
      if (s) await tx.insert(auditEvents).values(audit(c, "view", "card", null, id, { card: s.card?.shortCode ?? null }));
      return s;
    });
    return sheet ? c.json(sheet) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // CLIENT-04, VISIT-02: issue a card, or replace the working one. The old card stops working at once.
  r.post("/clients/:id/card", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const raw = (await c.req.json().catch(() => ({}))) as { reason?: unknown };
    const reason = raw?.reason === undefined || raw.reason === null ? null : (raw.reason as CardReplaceReason);
    if (reason !== null && !(CARD_REPLACE_REASONS as readonly string[]).includes(reason)) throw new Invalid("Say why: lost, damaged or replaced");
    const place = await placeOf(c);
    const sheet = await inTenant(c, async (tx) => {
      const [client] = await tx.select({ status: clients.status }).from(clients).where(eq(clients.id, id));
      if (!client) return null;
      if (client.status === "discharged") throw new Invalid("A discharged individual gets no visit code. Make the individual active first");
      const ended = await endCard(tx, id, reason ?? "reissued");
      if (ended.length && !reason) throw new Invalid("This individual has a working visit code. Say why it is being replaced: lost, damaged or replaced");
      const made = await issueCard(tx, id, place.prefix, c.var.userId);
      await tx.insert(auditEvents).values(audit(c, "create", "card", made.id, id, { card: made.shortCode, ...(ended.length ? { replaced: reason } : {}) }));
      return sheetOf(tx, id, place);
    });
    return sheet ? c.json(sheet, 201) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  return r;
}
