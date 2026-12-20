// VISIT-06: what the phone saved with no signal, waiting to send. Kept in
// IndexedDB and encrypted with AES-GCM under a key the browser keeps and never
// lets out (non-extractable), so client details are never stored as plain text
// on the phone (hipaa-compliance.md). Only the ID, order and time stay
// readable. Sent items are deleted; items the server refuses stay, with why,
// until the consultant removes them.
import type { SyncItem, SyncItemResult, SyncKind } from "@tendline/contracts";

const DB = "tendline-outbox";
const ITEMS = "items";
const KEYS = "keys";
const KEY_ID = "outbox";
/** Saved when the server refused an item without saying why; screens show whyRefused() instead. Older entries hold the same text. */
export const NO_REASON = "The server refused it";
/**
 * Why the office refused an item, in the reader's language (VISIT-11): the words
 * for the sync's own codes, the server's words for an English reader, and a
 * plain line in the reader's language otherwise. The server writes in English.
 */
export function whyRefused(
  e: Pick<OutboxEntry, "refused" | "refusedCode">,
  lang: string,
  w: { noReason: string; refusedFor: Record<string, string>; refusedOther: string },
): string | null {
  if (e.refused === null) return null;
  const known = e.refusedCode ? w.refusedFor[e.refusedCode] : undefined;
  if (known) return known;
  if (e.refused === NO_REASON) return w.noReason;
  return lang === "en" ? e.refused : w.refusedOther;
}
/** Fired on window whenever the outbox changes, so every screen showing it can read it again. */
export const OUTBOX_EVENT = "tendline:outbox";

/**
 * What the outbox screen shows for an item, kept inside the encrypted part.
 * The screen names the item from its kind, in the reader's language (VISIT-11).
 */
export interface OutboxLabel {
  /** "Yesenia R." */
  client: string;
  /** "Check-in", "Note": English words saved before VISIT-11, shown only for a kind the app no longer knows. */
  what?: string;
}
export interface OutboxEntry {
  id: string;
  seq: number;
  item: SyncItem;
  label: OutboxLabel;
  /** Set when the server refused it, in the server's (English) words. */
  refused: string | null;
  /** The sync's code for why (SyncItemResult.code); missing on entries refused before VISIT-11. */
  refusedCode?: string | null;
}
interface Sealed {
  id: string;
  seq: number;
  iv: Uint8Array<ArrayBuffer>;
  data: ArrayBuffer;
}

function open(name = DB): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(ITEMS, { keyPath: "id" });
      req.result.createObjectStore(KEYS);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(db: IDBDatabase, store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(store, mode).objectStore(store));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function key(db: IDBDatabase): Promise<CryptoKey> {
  const found = await run<CryptoKey | undefined>(db, KEYS, "readonly", (s) => s.get(KEY_ID));
  if (found) return found;
  const made = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  await run(db, KEYS, "readwrite", (s) => s.put(made, KEY_ID));
  return made;
}

async function sealJson(db: IDBDatabase, id: string, seq: number, value: unknown): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(db), new TextEncoder().encode(JSON.stringify(value)));
  return { id, seq, iv, data };
}

async function unsealJson<T>(db: IDBDatabase, s: Sealed): Promise<T> {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: s.iv }, await key(db), s.data);
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}

const seal = (db: IDBDatabase, e: OutboxEntry) => sealJson(db, e.id, e.seq, { item: e.item, label: e.label, refused: e.refused, refusedCode: e.refusedCode ?? null });

async function unseal(db: IDBDatabase, s: Sealed): Promise<OutboxEntry> {
  const { item, label, refused, refusedCode } = await unsealJson<Omit<OutboxEntry, "id" | "seq">>(db, s);
  return { id: s.id, seq: s.seq, item, label, refused, refusedCode: refusedCode ?? null };
}

const changed = () => window.dispatchEvent(new Event(OUTBOX_EVENT));

// When this device last sent something, and since when it has had no signal.
// Times only, never what was sent, so they sit in plain local storage.
const LAST_SENT = "tl_last_sent";
const OFFLINE_SINCE = "tl_offline_since";

/** Storage turned off (SecurityError) or full (QuotaExceededError): the screens show no time, and nothing else changes. */
const storageOff = (e: unknown) => e instanceof DOMException && (e.name === "SecurityError" || e.name === "QuotaExceededError");

function remember(key: string, at: number | null) {
  try {
    if (at === null) localStorage.removeItem(key);
    else localStorage.setItem(key, String(at));
  } catch (e) {
    if (!storageOff(e)) throw e;
  }
}

function recall(key: string): number | null {
  try {
    const v = Number(localStorage.getItem(key));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch (e) {
    if (!storageOff(e)) throw e;
    return null;
  }
}

/** The sync times the outbox screen and the sync state show (milliseconds since 1970), or null. */
export function syncTimes(): { lastSent: number | null; offlineSince: number | null } {
  return { lastSent: recall(LAST_SENT), offlineSince: recall(OFFLINE_SINCE) };
}

/** Called when the signal goes or comes back. Keeps the first moment it went. */
export function markOffline(offline: boolean) {
  if (offline && recall(OFFLINE_SINCE) !== null) return;
  remember(OFFLINE_SINCE, offline ? Date.now() : null);
  changed();
}

/** Everything waiting or refused, in the order it happened. */
export async function listOutbox(): Promise<OutboxEntry[]> {
  const db = await open();
  const sealed = await run<Sealed[]>(db, ITEMS, "readonly", (s) => s.getAll());
  const entries = await Promise.all(sealed.map((s) => unseal(db, s)));
  return entries.sort((a, b) => a.seq - b.seq);
}

/**
 * Keep an action to send later. A note, behavior or goal data save replaces a waiting save
 * of the same kind for the same visit: only the latest one matters.
 */
export async function queue(kind: SyncKind, visitId: string, body: object, label: OutboxLabel): Promise<void> {
  const db = await open();
  const now = new Date();
  if (kind === "note" || kind === "behavior" || kind === "goals") {
    for (const e of await listOutbox()) {
      if (e.item.kind === kind && e.item.visitId === visitId && !e.refused) await run(db, ITEMS, "readwrite", (s) => s.delete(e.id));
    }
  }
  const entry: OutboxEntry = { id: crypto.randomUUID(), seq: now.getTime(), item: { id: "", kind, visitId, at: now.toISOString(), body }, label, refused: null };
  entry.item.id = entry.id;
  // Encrypt first: an IndexedDB transaction closes if it waits on anything else.
  const sealed = await seal(db, entry);
  await run(db, ITEMS, "readwrite", (s) => s.put(sealed));
  changed();
}

/** Take an item out: sent, or a refused one the consultant has dealt with. */
export async function removeFromOutbox(id: string): Promise<void> {
  const db = await open();
  await run(db, ITEMS, "readwrite", (s) => s.delete(id));
  changed();
}

export interface SendResult {
  sent: number;
  refused: number;
  waiting: number;
}

/** Send what is waiting, in order, through this app's server. Throws when there is still no connection. */
export async function sendOutbox(): Promise<SendResult> {
  const waiting = (await listOutbox()).filter((e) => !e.refused);
  if (!waiting.length) return { sent: 0, refused: 0, waiting: 0 };
  const res = await fetch("/sync", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ deviceNow: new Date().toISOString(), items: waiting.map((e) => e.item) }),
  });
  if (!res.ok) throw new Error(`Sending failed with ${res.status}`);
  const { results } = (await res.json()) as { results: SyncItemResult[] };
  const db = await open();
  let sent = 0;
  let refused = 0;
  for (const r of results) {
    const e = waiting.find((x) => x.id === r.id);
    if (!e) continue;
    if (r.status === "sent") {
      sent += 1;
      await run(db, ITEMS, "readwrite", (s) => s.delete(e.id));
    } else if (r.status === "refused") {
      refused += 1;
      const sealed = await seal(db, { ...e, refused: r.error ?? NO_REASON, refusedCode: r.code ?? null });
      await run(db, ITEMS, "readwrite", (s) => s.put(sealed));
    }
  }
  if (sent) remember(LAST_SENT, Date.now());
  changed();
  return { sent, refused, waiting: waiting.length - sent - refused };
}

/** No connection: the phone says it is offline, or the request never reached the server. */
export function isOffline(e?: unknown): boolean {
  return (typeof navigator !== "undefined" && !navigator.onLine) || e instanceof TypeError;
}

// CRISIS-02: what is typed during a crisis call, kept on this device every few
// seconds so a dropped signal or a closed tab loses nothing. Encrypted the same
// way as the outbox, in a database of its own so the outbox's never changes version.
const DRAFTS = "tendline-drafts";
/** A draft older than this is dropped unread. */
const DRAFT_HOURS = 12;
/** Fired on window whenever a draft is kept or dropped. */
export const DRAFTS_EVENT = "tendline:drafts";
const draftsChanged = () => window.dispatchEvent(new Event(DRAFTS_EVENT));

/** Keep (or replace) the draft under `id`. */
export async function keepDraft(id: string, value: object): Promise<void> {
  const db = await open(DRAFTS);
  const sealed = await sealJson(db, id, Date.now(), value);
  await run(db, ITEMS, "readwrite", (s) => s.put(sealed));
  draftsChanged();
}

/** Every draft whose ID `wanted` takes, the newest first. */
export async function listDrafts<T>(wanted: (id: string) => boolean): Promise<{ id: string; value: T; at: number }[]> {
  const db = await open(DRAFTS);
  const ids = (await run<IDBValidKey[]>(db, ITEMS, "readonly", (s) => s.getAllKeys())).map(String).filter(wanted);
  const found = await Promise.all(ids.map(async (id) => ({ id, draft: await readDraft<T>(id) })));
  return found.flatMap(({ id, draft }) => (draft ? [{ id, ...draft }] : [])).sort((a, b) => b.at - a.at);
}

/** The draft under `id` and when it was kept, or null when there is none or it is too old. */
export async function readDraft<T>(id: string): Promise<{ value: T; at: number } | null> {
  const db = await open(DRAFTS);
  const sealed = await run<Sealed | undefined>(db, ITEMS, "readonly", (s) => s.get(id));
  if (!sealed) return null;
  if (Date.now() - sealed.seq > DRAFT_HOURS * 3600_000) {
    await run(db, ITEMS, "readwrite", (s) => s.delete(id));
    return null;
  }
  return { value: await unsealJson<T>(db, sealed), at: sealed.seq };
}

/** Drop the draft: the call was saved. */
export async function dropDraft(id: string): Promise<void> {
  const db = await open(DRAFTS);
  await run(db, ITEMS, "readwrite", (s) => s.delete(id));
  draftsChanged();
}
