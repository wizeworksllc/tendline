// REL-17 (D-115): the release notes, one small JSON file for each change.
// notes/next/ holds the changes not in a release yet; notes/<version>/ holds a
// release: its release.json (version and date) and the notes that went into it.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  RELEASE_APPS,
  RELEASE_NOTE_KINDS,
  RELEASE_PLACES,
  STAFF_ROLES,
  WHATS_NEW_APPS,
  type Release,
  type ReleaseApp,
  type ReleaseNote,
  type ReleaseNoteFor,
  type ReleaseNoteKind,
  type ReleaseNoteWords,
  type ReleasePlace,
  type StaffRole,
  type WhatsNewApp,
  type WhatsNewCount,
  type WhatsNewItem,
} from "@tendline/contracts";

export interface Releases {
  /** Changes merged but not in a release yet. */
  next: ReleaseNote[];
  /** Newest first. */
  released: Release[];
}

export const VERSION = /^\d+\.\d+\.\d+$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const REQUIREMENT = /^[A-Z][A-Z0-9]*-\d+$/;
/** A title is one line in the list; the text is two. */
export const TITLE_MAX = 70;
export const TEXT_MAX = 200;

type Raw = Record<string, unknown>;
const isRaw = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => (list as readonly unknown[]).includes(v);

function words(v: unknown, at: string, wrong: string[], textNeeded: boolean): ReleaseNoteWords {
  const w = isRaw(v) ? v : {};
  const read = (key: "title" | "text", max: number, needed: boolean) => {
    const text = typeof w[key] === "string" ? w[key].trim() : "";
    if (needed && !text) wrong.push(`${at}.${key} is missing`);
    if (text.length > max) wrong.push(`${at}.${key} is ${text.length} characters; ${max} at most`);
    return text;
  };
  const title = read("title", TITLE_MAX, true);
  if (title.endsWith(".")) wrong.push(`${at}.title ends with a period`);
  return { title, text: read("text", TEXT_MAX, textNeeded) };
}

function audience(app: ReleaseApp, v: unknown, wrong: string[]): ReleaseNoteFor {
  const at = `apps.${app}`;
  if (!isRaw(v)) {
    wrong.push(`${at} must be an object, such as {} for everyone`);
    return { roles: null, place: null };
  }
  const roles = v.roles ?? null;
  if (roles !== null && !(Array.isArray(roles) && roles.length && roles.every((r) => oneOf(STAFF_ROLES, r)))) wrong.push(`${at}.roles must list some of: ${STAFF_ROLES.join(", ")}`);
  const place = v.place ?? null;
  if (place !== null) {
    const found = typeof place === "string" && Object.hasOwn(RELEASE_PLACES, place) ? (RELEASE_PLACES[place as ReleasePlace] as Partial<Record<ReleaseApp, string>>) : null;
    if (!found) wrong.push(`${at}.place must be one of: ${Object.keys(RELEASE_PLACES).join(", ")}`);
    else if (!found[app]) wrong.push(`${at}.place "${String(place)}" is not a page in that app`);
  }
  return { roles: roles as StaffRole[] | null, place: place as ReleasePlace | null };
}

const KEYS = ["kind", "apps", "website", "requirements", "pull", "en", "es"]; // slop-ok: the fields of a note file, checked only here

/** One note, checked. Throws with everything wrong with it, by file name. */
export function parseNote(id: string, v: unknown): ReleaseNote {
  const wrong: string[] = [];
  const raw = isRaw(v) ? v : {};
  if (!isRaw(v)) wrong.push("the file must hold one JSON object");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) wrong.push("name the file in lower case with dashes, such as add-a-customer.json");
  for (const key of Object.keys(raw)) if (!KEYS.includes(key)) wrong.push(`${key} is not a field`);

  const kind = raw.kind as ReleaseNoteKind;
  if (!oneOf(RELEASE_NOTE_KINDS, kind)) wrong.push(`kind must be one of: ${RELEASE_NOTE_KINDS.join(", ")}`);
  const internal = kind === "internal";

  const apps: ReleaseNote["apps"] = {};
  for (const [app, who] of Object.entries(isRaw(raw.apps) ? raw.apps : {})) {
    if (oneOf(RELEASE_APPS, app)) apps[app] = audience(app, who, wrong);
    else wrong.push(`apps.${app}: use some of ${RELEASE_APPS.join(", ")}`);
  }
  if (internal && Object.keys(apps).length) wrong.push("an internal note is for no app: leave apps out");
  if (!internal && !Object.keys(apps).length) wrong.push("apps must say which app changed");

  if (raw.website !== undefined && typeof raw.website !== "boolean") wrong.push("website must be true or false");
  const website = raw.website === true;
  if (website && !(["staff", "field", "portal"] as const).some((a) => apps[a])) wrong.push("website is only for a change in the office app, the consultant app or the portal");

  const requirements = raw.requirements;
  if (!(Array.isArray(requirements) && requirements.length && requirements.every((r) => typeof r === "string" && REQUIREMENT.test(r)))) wrong.push('requirements must list the IDs, such as ["BILL-07"]');
  if (raw.pull !== undefined && !(Number.isInteger(raw.pull) && (raw.pull as number) > 0)) wrong.push("pull must be the pull request's number");

  const englishOnly = internal || Object.keys(apps).every((a) => a === "console");
  const en = words(raw.en, "en", wrong, !internal);
  if (englishOnly && raw.es !== undefined) wrong.push("only operators read this note: leave es out");
  const es = englishOnly ? null : words(raw.es, "es", wrong, true);

  if (wrong.length) throw new Error(`Release note ${id}.json: ${wrong.join("; ")}`);
  return { id, kind, apps, website, requirements: requirements as string[], pull: (raw.pull as number | undefined) ?? null, en, es };
}

const readJson = (file: string): unknown => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    throw new Error(`${file} is not JSON: ${(e as Error).message}`, { cause: e });
  }
};

/** The order the kinds come in within a release. */
const byKind = (a: ReleaseNote, b: ReleaseNote) => RELEASE_NOTE_KINDS.indexOf(a.kind) - RELEASE_NOTE_KINDS.indexOf(b.kind) || a.id.localeCompare(b.id);

function notesIn(dir: string): ReleaseNote[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json") && f !== "release.json")
    .map((f) => parseNote(f.slice(0, -".json".length), readJson(join(dir, f))))
    .sort(byKind);
}

/** Below 0 when a is older than b. */
export function compareVersions(a: string, b: string): number {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number)) as [number[], number[]];
  return x[0]! - y[0]! || x[1]! - y[1]! || x[2]! - y[2]!;
}

/** Every release and what waits for the next one. Throws when a file is wrong, so a bad note never ships. */
export function loadReleases(dir: string): Releases {
  const released = readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== "next")
    .map((d): Release => {
      if (!VERSION.test(d.name)) throw new Error(`notes/${d.name} is not a version`);
      const about = readJson(join(dir, d.name, "release.json"));
      if (!isRaw(about) || about.version !== d.name || typeof about.date !== "string" || !DAY.test(about.date)) throw new Error(`notes/${d.name}/release.json must hold its version and date`);
      return { version: d.name, date: about.date, notes: notesIn(join(dir, d.name)) };
    })
    .sort((a, b) => compareVersions(b.version, a.version));
  return { next: notesIn(join(dir, "next")), released };
}

// ---------------------------------------------------------------------------
// What one person sees (REL-18).

export interface Reader {
  app: WhatsNewApp;
  roles: readonly StaffRole[];
  /** The newest release they have read in this app; null when they never opened What's new. */
  read: string | null;
  /** The day they were added, YYYY-MM-DD: releases up to then are not news to them. Null for nobody in particular. */
  since: string | null;
}

/**
 * The changes in one release, as this person sees them: the ones for them
 * first. The office reads every app's changes, the portal's too, so it can
 * tell families; a consultant reads only their own app's. Operators' own
 * changes are never here.
 */
function itemsFor(notes: ReleaseNote[], reader: Pick<Reader, "app" | "roles">): WhatsNewItem[] {
  const items = notes.flatMap((n): WhatsNewItem[] => {
    if (n.kind === "internal" || !n.es) return [];
    const here = n.apps[reader.app];
    const forYou = !!here && (here.roles === null || here.roles.some((r) => reader.roles.includes(r)));
    if (reader.app === "field" && !forYou) return [];
    const app = here ? reader.app : ([...WHATS_NEW_APPS, "portal"] as const).find((a) => n.apps[a]);
    if (!app) return [];
    const place = forYou ? here.place : null;
    const href = place && (RELEASE_PLACES[place] as Partial<Record<WhatsNewApp, string>>)[reader.app];
    return [{ id: n.id, kind: n.kind, words: { en: n.en, es: n.es }, forYou, place: place && href ? { id: place, href } : null, app, roles: n.apps[app]!.roles }];
  });
  return [...items.filter((i) => i.forYou), ...items.filter((i) => !i.forYou)];
}

const isUnread = (r: Release, reader: Reader): boolean =>
  reader.read ? compareVersions(r.version, reader.read) > 0 : reader.since !== null && r.date > reader.since;

/** Every release with something this person may read, newest first. */
export function whatsNew(released: Release[], reader: Reader): Array<{ version: string; date: string; unread: boolean; items: WhatsNewItem[] }> {
  return released
    .map((r) => {
      const items = itemsFor(r.notes, reader);
      return { version: r.version, date: r.date, unread: isUnread(r, reader) && items.some((i) => i.forYou), items };
    })
    .filter((r) => r.items.length);
}

/** The changes for this person in releases they have not read, or null when there are none. */
export function unreadCount(released: Release[], reader: Reader): WhatsNewCount | null {
  const unread = whatsNew(released, reader).filter((r) => r.unread);
  if (!unread.length) return null;
  return { count: unread.reduce((n, r) => n + r.items.filter((i) => i.forYou).length, 0), version: unread[0]!.version };
}

/** The website's releases (MKT-08): only the notes marked for it. */
export function websiteReleases(released: Release[]): Release[] {
  return released.map((r) => ({ ...r, notes: r.notes.filter((n) => n.website) })).filter((r) => r.notes.length);
}
