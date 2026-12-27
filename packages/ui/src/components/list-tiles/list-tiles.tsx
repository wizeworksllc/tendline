import type { ElementType } from "react";
import { ChevronRight } from "../../icons";

/** The colour of a tile says what kind of number it is: `main` the whole list, `short` soon a problem, `over` a problem, `step` on its way, `approved` done. */
export const TILE_TONE = {
  main: "bg-tile-main text-tile-main-content",
  short: "bg-tile-short text-tile-short-content",
  over: "bg-tile-over text-tile-over-content",
  step: "bg-tile-step text-tile-step-content",
  approved: "bg-tile-approved text-tile-approved-content",
  none: "bg-tile-none text-tile-none-content",
} as const;

export interface ListTile {
  key: string;
  label: string;
  /** Where the label does not fit: a tablet and a phone. */
  short?: string;
  value: number | string;
  /** A few words after the number. */
  sub?: string;
  tone: Exclude<keyof typeof TILE_TONE, "none">;
  /** Nothing is there: the tile is grey. Left out, a value of 0 says so. */
  empty?: boolean;
  /** The list it opens. */
  href: string;
  /** The list already shows it. */
  on?: boolean;
}

/** Where the tiles share one line. Under a list the first is wider; in a record's main column (D-161) three equal ones fit sooner. */
const LINE = {
  list: { gap: "@2xl:gap-2.5", first: "@max-2xl:col-span-full", pad: "@2xl:px-4", long: "@max-4xl:hidden", short: "@4xl:hidden", value: "text-3xl @max-2xl:text-2xl", sub: "@max-2xl:sr-only" },
  record: { gap: "@xl:gap-2.5", first: "@max-xl:col-span-full", pad: "@xl:px-4", long: "@max-xl:hidden", short: "@xl:hidden", value: "text-3xl @max-xl:text-2xl", sub: "@max-xl:sr-only" },
} as const;

/**
 * D-157, D-159: a list's numbers as one short row of colour tiles, under the search bar. The first is the whole list
 * and wider; every one opens the rows it counts and has the same arrow, a grey one too. The one in use has an outline.
 * On a phone the first has its own line, and the others show the number only.
 */
export function ListTiles({ label, tiles, link: LinkAs = "a", record = false }: { label: string; tiles: ListTile[]; link?: ElementType; record?: boolean }) {
  const [main, ...rest] = tiles;
  if (!main) return null;
  // Four tiles under the first would be too narrow on a phone in one row.
  const across = rest.length === 1 ? "grid-cols-1" : rest.length === 3 ? "grid-cols-3" : "grid-cols-2";
  const at = record ? LINE.record : LINE.list;
  const wide = record
    ? ({ 0: "", 1: "@xl:grid-cols-2", 2: "@xl:grid-cols-3" }[rest.length] ?? "@xl:grid-cols-4")
    : { 0: "", 1: "@2xl:grid-cols-[1.4fr_1fr]", 2: "@2xl:grid-cols-[1.4fr_1fr_1fr]", 3: "@2xl:grid-cols-[1.4fr_1fr_1fr_1fr]" }[rest.length] ?? "@2xl:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]";
  const tile = (t: ListTile, first: boolean) => {
    const empty = !first && (t.empty ?? (t.value === 0 || t.value === "0"));
    return (
      <LinkAs
        key={t.key}
        href={t.href}
        scroll={false}
        data-tile={t.key}
        aria-current={t.on ? "true" : undefined}
        className={`flex min-h-21 min-w-0 flex-col justify-between rounded-box py-2.5 hover:brightness-97 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content ${first ? `px-4 ${at.first}` : `px-3 ${at.pad}`} ${TILE_TONE[empty ? "none" : t.tone]} ${t.on && !first ? "outline-2 outline-offset-2 outline-current" : ""}`}
      >
        <span className="flex items-center gap-1 text-sm font-semibold">
          <span className={`min-w-0 truncate ${t.short ? at.long : ""}`}>{t.label}</span>
          {t.short && <span className={`min-w-0 truncate ${at.short}`}>{t.short}</span>}
          <ChevronRight aria-hidden className="ms-auto size-4 flex-none" />
        </span>
        <span className="flex min-w-0 items-baseline gap-2">
          <span className={`shrink-0 leading-none font-semibold whitespace-nowrap tracking-tight tabular-nums ${first ? "text-4xl" : at.value}`}>{t.value}</span>
          {t.sub && <span className={`min-w-0 truncate text-sm ${first ? "" : at.sub}`}>{t.sub}</span>}
        </span>
      </LinkAs>
    );
  };
  return (
    <section aria-label={label} data-list-tiles className="@container">
      <div className={`grid gap-2 ${at.gap} ${across} ${wide}`}>
        {tile(main, true)}
        {rest.map((t) => tile(t, false))}
      </div>
    </section>
  );
}
