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

/**
 * D-157, D-159: a list's numbers as one short row of colour tiles, under the search bar. The first is the whole list
 * and wider; every one opens the rows it counts and has the same arrow, a grey one too. The one in use has an outline.
 * On a phone the first has its own line, and the others show the number only.
 */
export function ListTiles({ label, tiles, link: LinkAs = "a" }: { label: string; tiles: ListTile[]; link?: ElementType }) {
  const [main, ...rest] = tiles;
  if (!main) return null;
  // Four tiles under the first would be too narrow on a phone in one row.
  const across = rest.length === 1 ? "grid-cols-1" : rest.length === 3 ? "grid-cols-3" : "grid-cols-2";
  const wide = { 0: "", 1: "@2xl:grid-cols-[1.4fr_1fr]", 2: "@2xl:grid-cols-[1.4fr_1fr_1fr]", 3: "@2xl:grid-cols-[1.4fr_1fr_1fr_1fr]" }[rest.length] ?? "@2xl:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]";
  const tile = (t: ListTile, first: boolean) => {
    const empty = !first && (t.empty ?? (t.value === 0 || t.value === "0"));
    return (
      <LinkAs
        key={t.key}
        href={t.href}
        scroll={false}
        data-tile={t.key}
        aria-current={t.on ? "true" : undefined}
        className={`flex min-h-21 min-w-0 flex-col justify-between rounded-box py-2.5 hover:brightness-97 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content ${first ? "px-4 @max-2xl:col-span-full" : "px-3 @2xl:px-4"} ${TILE_TONE[empty ? "none" : t.tone]} ${t.on && !first ? "outline-2 outline-offset-2 outline-current" : ""}`}
      >
        <span className="flex items-center gap-1 text-sm font-semibold">
          <span className={`min-w-0 truncate ${t.short ? "@max-4xl:hidden" : ""}`}>{t.label}</span>
          {t.short && <span className="min-w-0 truncate @4xl:hidden">{t.short}</span>}
          <ChevronRight aria-hidden className="ms-auto size-4 flex-none" />
        </span>
        <span className="flex min-w-0 items-baseline gap-2">
          <span className={`shrink-0 leading-none font-semibold whitespace-nowrap tracking-tight tabular-nums ${first ? "text-4xl" : "text-3xl @max-2xl:text-2xl"}`}>{t.value}</span>
          {t.sub && <span className={`min-w-0 truncate text-sm ${first ? "" : "@max-2xl:sr-only"}`}>{t.sub}</span>}
        </span>
      </LinkAs>
    );
  };
  return (
    <section aria-label={label} data-list-tiles className="@container">
      <div className={`grid gap-2 @2xl:gap-2.5 ${across} ${wide}`}>
        {tile(main, true)}
        {rest.map((t) => tile(t, false))}
      </div>
    </section>
  );
}
