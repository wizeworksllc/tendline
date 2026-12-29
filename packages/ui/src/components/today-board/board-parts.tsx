import { Children, type ComponentType, type ReactNode } from "react";
import { Badge, Card, Heading, Join, Meter, Skeleton } from "@wizeworks/silicaui-react";
import { BOARD_RANGES, BOARD_RANGE_START, type BoardBusy, type BoardMonth, type BoardRange } from "@tendline/contracts";
import type { FieldFormat, HomeWords, TodayBoardWords } from "@tendline/i18n";
import { ChevronRight } from "../../icons";
import { TODO_ROWS, type TodoItem } from "../home-parts/home-parts";
import { HeroChart } from "./hero-chart";
import { roundStep, type HeroData } from "./hero-data";

/** The app's link (next/link in a Next app), so this package needs no router. */
type LinkLike = ComponentType<{ href: string; className?: string; children: ReactNode }>;

/**
 * D-173: where each card of Today sits. A phone gives what a person acts on
 * first: the visit now, then To do, then the large chart. From 42rem of page
 * two columns, the chart across both; from 64rem three, the chart across two.
 */
const PLACE = {
  hero: "order-3 @2xl:order-1 @2xl:col-span-2 @5xl:col-span-4",
  now: "order-1 @2xl:order-2 @5xl:col-span-2",
  todo: "order-2 @2xl:order-4 @2xl:col-span-2 @5xl:order-3 @5xl:col-span-4",
  month: "order-4 @2xl:order-3 @5xl:order-4 @5xl:col-span-2",
  /** The month when the visit card is not there: a tablet gives it the whole row. */
  monthAlone: "order-4 @2xl:order-3 @2xl:col-span-2 @5xl:order-4 @5xl:col-span-2",
  /** The chart or To do with no card beside it. */
  wide: "order-3 @2xl:order-1 @2xl:col-span-2 @5xl:col-span-6",
} as const;

export function BoardGrid({ children }: { children: ReactNode }) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-6">{children}</div>
    </div>
  );
}
export function BoardCell({ at, children }: { at: keyof typeof PLACE; children: ReactNode }) {
  return <div className={`min-w-0 *:h-full ${PLACE[at]}`}>{children}</div>;
}

/** The cards after the first four, with no hole at the end: the last row shares the width it has. */
export function BoardRest({ children }: { children: ReactNode }) {
  const cards = Children.toArray(children);
  const over = cards.length % 3;
  return cards.map((card, i) => {
    const left = cards.length - i;
    const wide = over === 1 && left === 1 ? "@5xl:col-span-6" : over === 2 && left <= 2 ? "@5xl:col-span-3" : "@5xl:col-span-2";
    return (
      <div key={i} className={`order-5 min-w-0 *:h-full ${wide} ${left === 1 && cards.length % 2 === 1 ? "@2xl:max-@5xl:col-span-2" : ""}`}>
        {card}
      </div>
    );
  });
}

/** The chart's 7 days, 28 days and Year. Each is an address, so the back button and a saved link keep it. */
export function BoardRangeSwitch({ range, words: w, path, link: Link }: { range: BoardRange; words: TodayBoardWords; path: string; link: ComponentType<{ href: string; scroll?: boolean; className?: string; "aria-current"?: "true"; children: ReactNode }> }) {
  return (
    <nav aria-label={w.rangeLabel} className="max-sm:w-full">
      <Join className="max-sm:flex max-sm:w-full">
        {BOARD_RANGES.map((r) => (
          <Link key={r} href={r === BOARD_RANGE_START ? path : `${path}?range=${r}`} scroll={false} {...(r === range ? { "aria-current": "true" as const } : {})} className={`btn join-item max-sm:min-h-11 max-sm:flex-1 max-sm:px-2 ${r === range ? "btn-soft btn-primary" : ""}`}>
            {w.range[r]}
          </Link>
        ))}
      </Join>
    </nav>
  );
}

/** The large chart with the app's links in it. */
export function BoardHero({ data, words, link: Link }: { data: HeroData; words: TodayBoardWords; link: LinkLike }) {
  return (
    <HeroChart
      data={data}
      label={data.tabs.map((t) => words.chart(t.label))}
      open={data.tabs.map((t) => (
        <Link key={t.key} href={t.open.href} className="inline-flex min-h-11 items-center gap-1 font-semibold text-white no-underline hover:underline sm:min-h-0">
          {t.open.label}
          <ChevronRight aria-hidden className="size-4" />
        </Link>
      ))}
    />
  );
}

export interface BoardLink {
  href: string;
  label: string;
}

/** One card: its name, a short fact or a count at the right, what it shows, and at the foot the one link to the page behind it. */
export function BoardCard({ title, note, count, foot, all, link: Link, children }: { title: string; note?: ReactNode; count?: number; foot?: ReactNode; all?: BoardLink | null; link: LinkLike; children: ReactNode }) {
  return (
    <Card className="@container">
      <section aria-label={title} className="flex h-full flex-col gap-3.5 px-5 py-4.5">
        <div className="flex min-h-6 items-center justify-between gap-3">
          <Heading level={2} size={6} className="min-w-0">
            {title}
          </Heading>
          {note && <span className="shrink-0 text-sm text-secondary tabular-nums">{note}</span>}
          {count !== undefined && count > 0 && <Badge variant="soft" size="sm">{count}</Badge>}
        </div>
        {children}
        {(foot || all) && (
          <div className="mt-auto flex flex-col gap-2.5">
            {foot && <p className="text-sm text-secondary">{foot}</p>}
            {all && (
              <Link href={all.href} className="link link-primary link-hover inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold sm:min-h-0">
                {all.label}
                <ChevronRight aria-hidden className="size-4" />
              </Link>
            )}
          </div>
        )}
      </section>
    </Card>
  );
}

/** The card's one large number, with what it is beside it. */
export function BoardFigure({ value, children, size = "lg" }: { value: ReactNode; children?: ReactNode; size?: "lg" | "md" }) {
  return (
    <p className="flex flex-wrap items-end gap-x-3 gap-y-0.5">
      <span className={`leading-none font-semibold whitespace-nowrap tabular-nums ${size === "lg" ? "text-4xl" : "text-3xl"}`}>{value}</span>
      <span className="min-w-0 text-sm text-secondary">{children}</span>
    </p>
  );
}

/** What a card says when it has nothing to show: what will be here, and when. */
export function BoardEmpty({ children }: { children: ReactNode }) {
  return <p className="text-secondary">{children}</p>;
}

/** Rows with a line between them. */
export function BoardRows({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col divide-y divide-base-300 *:py-2.5 *:first:pt-0 *:last:pb-0">{children}</ul>;
}

/** One row that opens its record: the whole row is the link (D-64). */
export function BoardRow({ href, lead, title, line, end, below, link: Link }: { href: string; lead?: ReactNode; title: ReactNode; line?: ReactNode; end?: ReactNode; below?: ReactNode; link: LinkLike }) {
  return (
    <li className="row-link-host relative flex flex-col gap-1.5">
      <span className="flex items-center gap-3">
        {lead}
        <span className="flex min-w-0 flex-1 flex-col">
          <Link href={href} className="row-link truncate font-semibold text-base-content no-underline hover:underline">
            {title}
          </Link>
          {line && <span className="truncate text-sm text-secondary">{line}</span>}
        </span>
        {end && <span className="shrink-0 text-sm text-secondary tabular-nums">{end}</span>}
      </span>
      {below}
    </li>
  );
}

const TODO_TONE = { waiting: "bg-primary/10 text-primary", warning: "bg-tile-short text-tile-short-content", error: "bg-tile-over text-tile-over-content" } as const;

/** D-132, D-173: To do as one of Today's cards. Five jobs, each with its one button, then "See all N". `urgent`: how many block work now. */
export function BoardTodo({ items, urgent, allHref, expanded = false, words, home, link }: { items: TodoItem[]; urgent: number; allHref: string; expanded?: boolean; words: TodayBoardWords; home: HomeWords; link: LinkLike }) {
  const shown = expanded ? items : items.slice(0, TODO_ROWS);
  return (
    <BoardCard
      title={home.todo}
      note={urgent > 0 ? <Badge size="sm" className="bg-tile-short text-tile-short-content">{words.urgent(urgent)}</Badge> : undefined}
      all={items.length > shown.length ? { href: allHref, label: home.seeAll(items.length) } : null}
      link={link}
    >
      {shown.length === 0 ? (
        <p role="status" className="text-secondary">{home.nothing}</p>
      ) : (
        <BoardRows>
          {shown.map((x) => (
            <li key={x.id} className="flex items-center gap-3">
              <span aria-hidden className={`flex size-9 shrink-0 items-center justify-center rounded-full [&>svg]:size-4.5 ${TODO_TONE[x.tone]}`}>{x.icon}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold @xl:truncate">{x.what}</span>
                {x.why && <span className="line-clamp-2 text-sm text-secondary @xl:line-clamp-1">{x.why}</span>}
              </span>
              <span className="shrink-0">{x.action}</span>
            </li>
          ))}
        </BoardRows>
      )}
    </BoardCard>
  );
}

/**
 * A panel under the numbers, with the look of the cards above it. It takes what
 * a home's HomePanel and HomeRow take (D-132), so a panel keeps its own rows;
 * the cards here have no icons, so `icon` is not drawn.
 */
export function BoardPanel({ title, count, all, more, link, children }: { title: string; icon?: ReactNode; count?: number; all?: BoardLink | null; more?: ReactNode; link: LinkLike; children: ReactNode }) {
  return (
    <BoardCard title={title} {...(count === undefined ? {} : { count })} all={all ?? null} link={link}>
      {children}
      {more && <div className="mt-auto flex flex-wrap gap-x-5 gap-y-1 [&_a:not(.text-error)]:text-primary">{more}</div>}
    </BoardCard>
  );
}
export function BoardPanelRow({ href, title, line, lead, end, below, action, link: Link }: { href?: string | null; title: ReactNode; line?: ReactNode; lead?: ReactNode; end?: ReactNode; below?: ReactNode; action?: ReactNode; link: LinkLike }) {
  return (
    <li className={`relative flex flex-col gap-1.5 ${href ? "row-link-host" : ""}`}>
      <span className={`flex items-center gap-3 ${action ? "max-sm:flex-wrap" : ""}`}>
        {lead}
        <span className="flex min-w-0 flex-1 flex-col">
          {href ? (
            <Link href={href} className="row-link truncate font-semibold text-base-content no-underline hover:underline">
              {title}
            </Link>
          ) : (
            <span className="truncate font-semibold">{title}</span>
          )}
          {line && <span className="truncate text-sm text-secondary">{line}</span>}
        </span>
        {end && <span className="flex shrink-0 items-center gap-3">{end}</span>}
        {action && <span className="row-link-over shrink-0 max-sm:w-full max-sm:*:w-full">{action}</span>}
      </span>
      {below}
    </li>
  );
}
/** The panels under the numbers, two across like the cards. `close`: right under the cards, so the page's wider gap closes to theirs. */
export function BoardPanels({ children, close = false }: { children: ReactNode; close?: boolean }) {
  return (
    <div className={`@container ${close ? "-mt-2" : ""}`}>
      <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 *:last:odd:col-span-full">{children}</div>
    </div>
  );
}

/** A bar to a total. `mark`: a black line at where it must be today. `short`: orange, for one that is behind; the words beside it say so too. */
export function BoardBar({ value, max, mark, short = false, thin = false, label }: { value: number; max: number; mark?: number; short?: boolean; thin?: boolean; label: string }) {
  return (
    <span className="relative block">
      <Meter value={Math.min(value, max)} max={max || 1} color={short ? "warning" : "primary"} size={thin ? "sm" : "md"} aria-label={label} aria-valuetext={`${Math.round((Math.min(value, max) / (max || 1)) * 100)}%`} />
      {mark !== undefined && max > 0 && <span aria-hidden className="absolute -inset-y-1 border-s-2 border-base-content" style={{ insetInlineStart: `${Math.min(100, (mark / max) * 100)}%` }} />}
    </span>
  );
}

/** A short amount as a mark at the end of a row. `short`: orange, it needs a look. */
export function BoardMark({ children, short = false }: { children: ReactNode; short?: boolean }) {
  return <Badge size="sm" {...(short ? { className: "bg-tile-short text-tile-short-content" } : { variant: "soft" as const })}>{children}</Badge>;
}

/** A name, an amount at its right, and the bar under both. No `href`: the reader can't open the record, so the row is plain. */
export function BoardBarRow({ href, name, amount, bar, lead, link: Link }: { href?: string | null; name: ReactNode; amount: ReactNode; bar: ReactNode; lead?: ReactNode; link: LinkLike }) {
  return (
    <li className={`relative flex items-center gap-3 ${href ? "row-link-host" : ""}`}>
      {lead}
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-3">
          {href ? (
            <Link href={href} className="row-link min-w-0 text-base-content no-underline hover:underline">
              {name}
            </Link>
          ) : (
            <span className="min-w-0">{name}</span>
          )}
          <span className="shrink-0 text-sm text-secondary tabular-nums">{amount}</span>
        </span>
        {bar}
      </span>
    </li>
  );
}

const x = (i: number, n: number) => (i / Math.max(1, n - 1)) * 100;
const path = (points: [number, number][]) => points.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(2)},${b.toFixed(2)}`).join(" ");

/** DASH-04: the month's hours as a line that grows, against the line it must follow, and what the booked visits add. */
export function MonthCard({ month: m, words, f, href, link }: { month: BoardMonth; words: TodayBoardWords; f: FieldFormat; href: string; link: LinkLike }) {
  const w = words.month;
  const n = (v: number) => f.number(v, Math.abs(v) >= 100 ? 0 : 1);
  const at = m.days.indexOf(m.today);
  const done = m.done.at(-1)!;
  const end = m.booked.at(-1)!;
  const need = m.needed?.[at];
  const gap = need === undefined ? 0 : done - need;
  const step = roundStep(Math.max(done, end, m.needed?.at(-1) ?? 0), 3);
  const top = step * 3;
  const y = (v: number) => 100 - (v / top) * 100;
  const line = (values: number[], from: number): [number, number][] => values.map((v, i) => [x(from + i, m.days.length), y(v)]);
  return (
    <BoardCard title={w.title} all={{ href, label: w.open }} foot={m.needed ? w.reach(n(end), n(m.needed.at(-1)!)) : w.reachNoPlan(n(end))} link={link}>
      {need === undefined ? (
        <BoardFigure size="md" value={words.hours(n(done))}>{w.noPlan}</BoardFigure>
      ) : (
        <BoardFigure size="md" value={Math.abs(gap) < 0.5 ? w.even : gap < 0 ? w.short(n(-gap)) : w.ahead(n(gap))}>{w.ofPlan}</BoardFigure>
      )}
      <div role="img" aria-label={need === undefined ? w.chartNoPlan(n(done)) : w.chart(n(done), n(need))} className="flex min-h-36 flex-1 flex-col gap-1.5 text-sm text-secondary">
        <div className="flex flex-1 gap-2 pt-2">
          <span className="relative tabular-nums">
            <span className="invisible">{f.number(top)}</span>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="absolute end-0 -translate-y-1/2 leading-none" style={{ top: `${100 - (i / 3) * 100}%` }}>
                {f.number(i * step, 1)}
              </span>
            ))}
          </span>
          <span className="relative me-2 flex-1">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="absolute inset-x-0 border-t border-base-300" style={{ top: `${(i / 3) * 100}%` }} />
            ))}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" fill="none" stroke="currentColor" strokeLinejoin="round">
              {m.needed && <path d={path(line(m.needed, 0))} strokeWidth={1.5} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" className="text-base-content" />}
              <path d={path(line([done, ...m.booked.slice(1)], at))} strokeWidth={2.5} strokeDasharray="2 4" vectorEffect="non-scaling-stroke" className="text-primary/60" />
              <path d={path(line(m.done, 0))} strokeWidth={2.5} vectorEffect="non-scaling-stroke" className="text-primary" />
            </svg>
            <span className="absolute size-3 -translate-1/2 rounded-full border-2 border-base-100 bg-primary" style={{ left: `${x(at, m.days.length)}%`, top: `${y(done)}%` }} />
          </span>
        </div>
        <span className="flex justify-between ps-10">
          <span>{f.monthDay(m.days[0]!)}</span>
          <span>{f.monthDay(m.days.at(-1)!)}</span>
        </span>
      </div>
      <div aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <LineKey className="border-primary">{w.done}</LineKey>
        <LineKey className="border-dotted border-primary/60">{w.booked}</LineKey>
        {/* slop-ok: a line's key in the chart's legend, not a box */}
        {m.needed && <LineKey className="border-dashed border-base-content">{w.needed}</LineKey>}
      </div>
    </BoardCard>
  );
}

function LineKey({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`w-4 border-t-3 ${className}`} />
      {children}
    </span>
  );
}

/** From free to busiest, one hue. */
// slop-ok: class names of the steps, not a value list
const HEAT = ["bg-primary/8", "bg-primary/25", "bg-primary/50", "bg-primary/75", "bg-primary", "bg-tile-main-deep"] as const;
/** The hours a day always shows; earlier or later work widens it. */
const FIRST_HOUR = 7;
const LAST_HOUR = 18;
const clockOf = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

/** What the busy card draws: the hours shown, each cell's step, and the busiest one. */
export function heatOf(b: BoardBusy) {
  const used = b.grid.flatMap((row) => row.flatMap((v, h) => (v > 0 ? [h] : [])));
  const from = Math.min(FIRST_HOUR, ...used);
  const to = Math.max(LAST_HOUR, ...used);
  const most = Math.max(...b.grid.flat());
  const day = b.grid.findIndex((row) => row.includes(most));
  return {
    from,
    to,
    most,
    busiest: most > 0 ? { day, hour: b.grid[day]!.indexOf(most) } : null,
    rows: b.grid.map((row) => row.slice(from, to + 1).map((v) => (v > 0 ? Math.max(1, Math.ceil((v / most) * (HEAT.length - 1))) : 0))),
  };
}

/** When the work happens: a square for each weekday and hour, darker when busier. `most`: the same in one sentence, for those who can't see it. */
export function BusyCard({ busy, title, low, high, most, words, f, href, link }: { busy: BoardBusy; title: string; low: string; high: (most: number) => string; most: (day: string, time: string, n: number) => string; words: TodayBoardWords; f: FieldFormat; href: string; link: LinkLike }) {
  const heat = heatOf(busy);
  // Any week will do for the names of its days.
  const dayName = (i: number) => f.label(f.weekday(`2026-12-${String(7 + i).padStart(2, "0")}`));
  const hours = Array.from({ length: heat.to - heat.from + 1 }, (_, i) => heat.from + i);
  const every = hours.length > 14 ? 4 : 3;
  return (
    <BoardCard title={title} note={words.busy.weeks(busy.weeks)} all={{ href, label: words.busy.open }} link={link}>
      {heat.busiest ? (
        <>
          <div role="img" aria-label={most(dayName(heat.busiest.day), f.clock(clockOf(heat.busiest.hour)), heat.most)} className="flex flex-col gap-0.5 text-sm text-secondary">
            {heat.rows.map((row, d) => (
              <span key={d} className="flex items-center gap-0.5">
                <span className="w-9 shrink-0 leading-none">{dayName(d)}</span>
                {row.map((step, h) => (
                  <span key={h} className={`h-5 flex-1 rounded-sm ${HEAT[step]}`} />
                ))}
              </span>
            ))}
            <span className="flex gap-0.5 pt-1">
              <span className="w-9 shrink-0" />
              {hours.map((h, i) => (
                <span key={h} className="relative h-4 flex-1">
                  {i % every === 0 && <span className="absolute start-0 leading-none whitespace-nowrap">{f.clock(clockOf(h)).replace(":00", "")}</span>}
                </span>
              ))}
            </span>
          </div>
          <div aria-hidden className="flex flex-wrap items-center gap-1.5 text-sm text-secondary">
            {low}
            {HEAT.map((c) => (
              <span key={c} className={`h-2.5 w-4 rounded-sm ${c}`} />
            ))}
            {high(heat.most)}
          </div>
        </>
      ) : (
        <BoardEmpty>{words.busy.none}</BoardEmpty>
      )}
    </BoardCard>
  );
}

export interface BoardColumn {
  key: string;
  label: string;
  value: number;
  /** What stands on the bar; nothing for a day off. */
  text: string;
  /** The part that is done, when the bar holds a plan. */
  done?: number;
  /** Orange: it has waited too long. */
  long?: boolean;
  strong?: boolean;
}

/** Bars side by side, each with its number on it and its name under it. */
export function BoardColumns({ columns, label }: { columns: BoardColumn[]; label: string }) {
  const top = Math.max(1, ...columns.map((c) => c.value));
  return (
    <div role="img" aria-label={`${label}: ${columns.map((c) => `${c.label} ${c.text}`).join(", ")}`} className="flex min-h-40 flex-1 items-stretch gap-1">
      {columns.map((c) => (
        <span key={c.key} className="flex min-w-0 flex-1 flex-col">
          <span className="flex flex-1 flex-col items-center justify-end border-b border-base-300">
            <span className={`text-sm tabular-nums ${c.value ? "font-semibold" : "text-secondary"}`}>{c.text}</span>
            {c.value > 0 && (
              <span className={`relative mt-1 w-7 max-w-full overflow-hidden rounded-t-sm ${c.long ? "bg-warning" : c.done === undefined ? "bg-primary" : "border border-b-0 border-primary/60 bg-primary/10"}`} style={{ height: `${(c.value / top) * 72}%` }}>
                {c.done !== undefined && <span className="absolute inset-x-0 bottom-0 bg-primary" style={{ height: `${Math.min(100, (c.done / c.value) * 100)}%` }} />}
              </span>
            )}
          </span>
          <span className={`pt-1.5 text-center text-xs leading-tight ${c.strong ? "font-semibold" : "text-secondary"}`}>{c.label}</span>
        </span>
      ))}
    </div>
  );
}

const STEP = { one: "bg-primary/50", two: "bg-primary/75", three: "bg-primary", four: "bg-tile-main-deep", wait: "bg-warning" } as const;
export interface BoardStep {
  key: string;
  label: string;
  value: number;
  tone: keyof typeof STEP;
  href: string;
}

/** Steps one under the other, each a bar as long as its number. Each opens its list. */
export function BoardSteps({ steps, link: Link }: { steps: BoardStep[]; link: LinkLike }) {
  const top = Math.max(1, ...steps.map((s) => s.value));
  return (
    <ul className="flex flex-col gap-3">
      {steps.map((s) => (
        <li key={s.key} className="row-link-host relative flex items-center gap-3">
          <Link href={s.href} className="row-link w-28 shrink-0 text-base-content no-underline hover:underline">
            {s.label}
          </Link>
          <span aria-hidden className="h-5 flex-1">
            <span className={`block h-full rounded-e-sm ${STEP[s.tone]}`} style={{ width: s.value ? `max(0.375rem, ${(s.value / top) * 100}%)` : 0 }} />
          </span>
          <span className="w-8 shrink-0 text-end font-semibold tabular-nums">{s.value}</span>
        </li>
      ))}
    </ul>
  );
}

/** A small line of the last values, its newest as a dot. */
export function BoardSpark({ values, label }: { values: number[]; label: string }) {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const y = (v: number) => (high === low ? 50 : 100 - ((v - low) / (high - low)) * 100);
  return (
    <span role="img" aria-label={label} className="relative block h-6 w-24 text-primary">
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" fill="none" stroke="currentColor" strokeLinejoin="round">
        <path d={path(values.map((v, i) => [x(i, values.length), y(v)]))} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      </svg>
      <span aria-hidden className="absolute start-full size-2 -translate-1/2 rounded-full bg-primary" style={{ top: `${y(values.at(-1)!)}%` }} />
    </span>
  );
}

/** How many at once over the last hours: thin bars, the last one is now. */
export function BoardNowBars({ bars, label, from, to }: { bars: number[]; label: string; from: string; to: string }) {
  const top = Math.max(1, ...bars);
  return (
    <div role="img" aria-label={label} className="flex flex-col gap-1.5 text-sm text-secondary">
      <span className="flex h-14 items-end gap-0.5">
        {bars.map((n, i) => (
          <span key={i} className={`flex-1 rounded-t-sm ${i === bars.length - 1 ? "bg-primary" : "bg-primary/50"}`} style={{ height: n ? `${(n / top) * 100}%` : 2 }} />
        ))}
      </span>
      <span className="flex justify-between">
        <span>{from}</span>
        <span>{to}</span>
      </span>
    </div>
  );
}

/** A card while its numbers load. */
export function BoardCardLoading({ label, tall = false }: { label: string; tall?: boolean }) {
  return (
    <Card role="status" aria-busy="true" aria-label={label}>
      <div className="flex h-full flex-col gap-3.5 px-5 py-4.5">
        <Skeleton className="h-6 w-40" />
        <Skeleton className={`w-full flex-1 ${tall ? "min-h-88" : "min-h-52"}`} />
      </div>
    </Card>
  );
}

/** The whole page of numbers while it loads, each card in its place. */
export function BoardLoading({ label }: { label: string }) {
  return (
    <BoardGrid>
      <BoardCell at="hero"><BoardCardLoading label={label} tall /></BoardCell>
      <BoardCell at="now"><BoardCardLoading label={label} tall /></BoardCell>
      <BoardCell at="todo"><BoardCardLoading label={label} /></BoardCell>
      <BoardCell at="month"><BoardCardLoading label={label} /></BoardCell>
      <BoardRest>
        {[0, 1, 2].map((i) => <BoardCardLoading key={i} label={label} />)}
      </BoardRest>
    </BoardGrid>
  );
}
