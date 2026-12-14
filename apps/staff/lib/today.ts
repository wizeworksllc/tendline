// Today, layout A (D-63): the day strip, the order of "Needs you", the summary
// line and the even rows of panels. Pure, so the rules have tests.
import type { VisitCounts } from "@tendline/contracts";
import { staffWords, type Lang } from "@tendline/i18n";

export type TaskTone = "error" | "warning" | "info" | "sign";

/** What the rules below read from a "Needs you" line. */
export interface TaskLike {
  key: string;
  tone: TaskTone;
}

/**
 * D-63: the fixed order of "Needs you". A late check-in is happening now, so it
 * leads; then the setup a new agency still needs and what blocks billing or work;
 * then what to act on this week (warnings and signatures); then what to read.
 */
export function taskRank(t: TaskLike): number {
  if (t.key === "late") return 0;
  if (t.tone === "error" || t.key === "setup") return 1;
  if (t.tone === "warning" || t.tone === "sign") return 2;
  return 3;
}

/** "Urgent today" holds the first two ranks; "This week" the rest. */
export function taskGroup(t: TaskLike): "urgent" | "week" {
  return taskRank(t) <= 1 ? "urgent" : "week";
}

/** The lines in their fixed order. Lines of the same rank keep the order the page found them in. */
export function sortTasks<T extends TaskLike>(tasks: T[]): T[] {
  return [...tasks].sort((a, b) => taskRank(a) - taskRank(b));
}

/**
 * The line under the date. It says what to start with and never repeats a
 * number the page shows elsewhere: the strip holds the day's visits and the
 * "Needs you" heading holds how many lines there are.
 */
export function todaySummary(tasks: TaskLike[], lang: Lang): string {
  const t = staffWords(lang).visits.today;
  if (!tasks.length) return t.nothing;
  const urgent = tasks.filter((x) => taskGroup(x) === "urgent").length;
  return urgent ? t.blocking(urgent) : t.nothingBlocking;
}

export interface StripTile {
  key: "to_start" | "in_progress" | "done" | "on_call";
  value: string;
  label: string;
  note?: string;
  href: string;
}

/**
 * D-63: the day strip. Facts about today only: the visits still to start, under
 * way and done, and who is on call. Never the day's total, which heads "Today's
 * visits". A reader who can't see the schedule gets no visit tiles; an agency
 * with no crisis line, or a reader who can't see the roster, no on-call tile.
 */
export function stripTiles(
  input: { counts: VisitCounts | null; inProgress: number; onCall: { name: string | null; until: string | null } | null },
  lang: Lang,
): StripTile[] {
  const w = staffWords(lang).visits.today.strip;
  const tiles: StripTile[] = [];
  if (input.counts) {
    tiles.push({ key: "to_start", value: String(input.counts.upcoming), label: w.toStart, href: "/visits?view=upcoming" });
    // The visits page has no "under way" tab: its day list shows each visit's state.
    tiles.push({ key: "in_progress", value: String(input.inProgress), label: w.inProgress, href: "/visits" });
    tiles.push({ key: "done", value: String(input.counts.done), label: w.done, href: "/visits?view=done" });
  }
  if (input.onCall) {
    const { name, until } = input.onCall;
    tiles.push({ key: "on_call", value: name ?? w.nobody, label: w.onCall, note: name && until ? w.until(until) : undefined, href: "/crisis" });
  }
  return tiles;
}

/** At most this many panels side by side on a wide screen. */
export const PANELS_PER_ROW = 4;

/**
 * D-63: the panels sit in even rows. Up to four make one row; more are split
 * as evenly as they go (five make 3 and 2, seven make 4 and 3), so no row
 * trails a single panel.
 */
export function panelRows(n: number): number[] {
  if (n <= 0) return [];
  const rows = Math.ceil(n / PANELS_PER_ROW);
  const base = Math.floor(n / rows);
  const extra = n % rows;
  return Array.from({ length: rows }, (_, i) => base + (i < extra ? 1 : 0));
}

/**
 * Today's layout classes (D-63), kept here so tests can read the rules.
 * - cardHead: a card's heading body. Silica's card-body grows (flex 1 1 auto), so a
 *   heading body in a stretched card took the spare height and pushed the rows to
 *   the bottom. It must not grow; the spare height goes below the last row.
 * - panel: every Today panel is a size container, so its rows answer to the
 *   panel's own width, not the window's.
 * - badgeRow / badgeText / badgeSlot: a row with a short badge on the right. In a
 *   panel under 20 rem (a quarter of the 1440 px page) the badge drops under the
 *   name and details, so they keep the full width; wider, it sits on the right.
 * - tile / tileValueWraps / tileMark: a strip tile is a link. It tints on hover,
 *   shows the focus ring when its link has keyboard focus, and carries a chevron
 *   at its top right. A long value (the person on call) wraps to two lines.
 */
export const TODAY_CLASS = {
  cardHead: "flex-none pb-2",
  panel: "@container h-full",
  badgeRow: "relative flex-col items-stretch gap-1.5 px-0 py-2.5 @xs:flex-row @xs:flex-nowrap @xs:items-start @xs:gap-3",
  badgeText: "flex min-w-0 flex-none flex-col gap-0.5 @xs:flex-1",
  badgeSlot: "self-start @xs:shrink-0",
  tile: "relative transition-colors hover:bg-base-200 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:-outline-offset-2 has-[a:focus-visible]:outline-primary",
  tileLink: "link link-hover pe-6 font-semibold text-base-content after:absolute after:inset-0 focus-visible:outline-none",
  tileMark: "pointer-events-none absolute end-3 top-3 size-5 text-primary",
  tileValueWraps: "line-clamp-2 text-xl leading-tight break-words @lg:text-2xl",
} as const;
