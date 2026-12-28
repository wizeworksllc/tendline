"use client";

import type { ElementType, ReactNode } from "react";
import { USAGE_CARDS, type UsageCard, type UsageLine, type UsageMonth } from "@tendline/contracts";
import { usageTotals, type UsageTotal } from "@tendline/domain";
import type { FieldFormat, ListPageWords, UsageWords } from "@tendline/i18n";
import { ArrowDown, ArrowUp, ChevronRight } from "../../icons";
import { barHref } from "../filter-bar/filter-bar";

/** What each app gives these parts: its list's address and query, its router, its link, its words. */
export interface UsageApp {
  path: string;
  params: URLSearchParams;
  navigate: (href: string) => void;
  /** Another page of the list: Back returns to this one. */
  turn: (href: string) => void;
  link: ElementType;
  words: UsageWords;
  /** The words of any list: its foot and its sorts. */
  listWords: ListPageWords["list"];
  f: FieldFormat;
}

/** The month's rows for the service, the staff member and the individual in the address: the same ones the list is narrowed to. */
export const usageRows = (usage: UsageMonth, params: URLSearchParams): UsageLine[] =>
  usage.rows.filter(
    (r) =>
      (!params.get("service") || r.service.kind === params.get("service")) &&
      (!params.get("staff") || r.staff.some((s) => s.id === params.get("staff"))) &&
      (!params.get("client") || r.client.id === params.get("client")),
  );

const NOTHING: Omit<UsageTotal, "unit"> = { numbers: { authorized: 0, scheduled: 0, completed: 0, used: 0, approved: 0 }, short: 0, over: 0, shortFor: 0, overFor: 0 };
const round = (n: number) => Math.round(n * 100) / 100;

const TONE = {
  short: "bg-tile-short text-tile-short-content",
  over: "bg-tile-over text-tile-over-content",
  step: "bg-tile-step text-tile-step-content",
  approved: "bg-tile-approved text-tile-approved-content",
  none: "bg-tile-none text-tile-none-content",
} as const;

export interface UsageTilesProps {
  usage: UsageMonth;
  app: UsageApp;
  /** How this app writes a name: the office in full, the consultant app the first name and an initial. */
  name: (client: UsageLine["client"]) => string;
  /** The list's status for the logs still to submit and the ones to review. Null when the list has none: the tile then opens the finished ones. */
  logs: { submit: string | null; review: string | null };
}

/**
 * VISIT-31 (D-153, D-156): the month in six colour tiles. The large one holds the hours scheduled, their target, and
 * whose hours the tiles show; that choice is the bar's own filter, so it narrows the list too. Every tile opens a list
 * and has the same arrow, a grey one too (D-157), so nobody has to guess: the large one, Short and Over open the Usage
 * view on everyone or on those rows; Completed opens every log; Used and Approved open what is still on its way there,
 * or the finished logs. A tile at 0 is grey, so colour always means something is there. A narrow page gives the large tile its own line.
 */
export function UsageTiles({ usage, app, name, logs }: UsageTilesProps) {
  const { words: w, f, params, link: LinkAs } = app;
  const rows = usageRows(usage, params);
  const who = USAGE_CARDS.find((x) => x === params.get("who")) ?? "all";
  const of = (x: UsageCard) => rows.filter((r) => x === "all" || r.who === x);
  const mine = of(who);
  const [first, ...others] = usageTotals(mine);
  // The tiles keep one unit while the choice changes, so 118 and 10 are of the same thing.
  const unit = usageTotals(rows)[0]?.unit ?? "hour";
  const same = first?.unit === unit;
  const main = same ? first : { unit, ...NOTHING };
  const rest = same ? others : first ? [first, ...others] : [];
  const n = main.numbers;
  const ended = usage.month < usage.today.slice(0, 7);
  const allMonths = params.get("month") === "all";
  // The numbers are one month's, so what a tile opens is that month's too.
  const month = allMonths ? "" : (params.get("month") ?? "");
  const usageOf = (result: "" | "short" | "over") => barHref(app.path, params, { show: "usage", result, view: "", sort: "", month });
  const logsOf = (view: string) => barHref(app.path, params, { show: "", result: "", view, sort: "", month });
  const inUsage = params.get("show") === "usage";
  const isOn = (view: string) => !inUsage && params.get("view") === view;
  /** The one person's name, or how many there are. */
  const people = (result: "short" | "over", count: number) => {
    const one = mine.find((r) => r.result === result && (r.service.unit === "15min" ? "hour" : r.service.unit) === unit);
    return count === 1 && one ? name(one.client) : count ? w.individuals(count) : w.noOne;
  };
  const left = { come: round(n.scheduled - n.completed), submit: round(n.completed - n.used), review: round(n.used - n.approved) };
  const all = (x: number) => (x > 0 ? w.allOfThem : "");
  const submit = left.submit > 0 && logs.submit ? logs.submit : "";
  const review = left.review > 0 && logs.review ? logs.review : "approved";
  const amount = (x: number) => brief(f, x);

  return (
    <section aria-label={`${w.usage}, ${f.month(usage.month)}`} className="@container flex flex-col gap-2">
      <div className="grid grid-cols-6 gap-2 @2xl:grid-cols-[1.8fr_.85fr_1fr_1fr] @2xl:grid-rows-[repeat(2,minmax(4.125rem,auto))] @2xl:gap-2.5 @4xl:grid-cols-[1.55fr_.9fr_1fr_1fr]">
        <div data-usage-card={who} className="relative col-span-6 flex min-w-0 gap-3 rounded-box bg-tile-main @2xl:@max-4xl:gap-2 py-2.5 ps-4 pe-2.5 text-tile-main-content @max-2xl:min-h-34 @2xl:col-span-1 @2xl:row-span-2">
          {/* The link covers the tile; the three buttons are over it. */}
          <LinkAs href={usageOf("")} scroll={false} aria-current={inUsage && !params.get("result") ? "true" : undefined} className="flex min-w-0 flex-1 flex-col justify-between after:absolute after:inset-0 after:rounded-box hover:after:bg-white/5 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-base-content">
            <div className="text-sm font-semibold">
              {w.scheduledOf[unit]}
              {allMonths && params.get("show") !== "usage" && <span className="block font-normal">{f.monthYear(usage.month)}</span>}
            </div>
            <div>
              <span className="block text-5xl leading-none font-semibold tracking-tight tabular-nums @2xl:@max-4xl:text-4xl">{amount(n.scheduled)}<ChevronRight aria-hidden className="ms-1 inline size-5" /></span> {/* slop-ok: the one number read first is this large in the approved drawing (D-156) */}
              <span className="mt-1 block text-sm">{n.authorized > 0 ? w.ofAuthorized(amount(n.authorized)) : w.noneOfAuthorized}</span>
            </div>
          </LinkAs>
          <div role="group" aria-label={w.whose} className="relative z-1 flex w-40 flex-none flex-col justify-center gap-1 @2xl:@max-4xl:w-34">
            {USAGE_CARDS.map((x) => (
              <button
                key={x}
                type="button"
                aria-pressed={x === who}
                onClick={() => app.navigate(barHref(app.path, params, { who: x === "all" ? "" : x }))}
                className={`flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-field px-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current @2xl:min-h-8.5 ${x === who ? "bg-base-100 text-tile-main-text" : "bg-tile-main-soft hover:brightness-95"}`}
              >
                {w.cards[x]}
                <span className="tabular-nums">{amount(usageTotals(of(x)).find((t) => t.unit === unit)?.numbers.scheduled ?? 0)}</span>
              </button>
            ))}
          </div>
        </div>
        <Tile link={LinkAs} label={w.results.short} value={amount(main.short)} sub={people("short", main.shortFor)} tone={main.short ? "short" : "none"} href={usageOf("short")} on={inUsage && params.get("result") === "short"} icon={main.short ? ArrowDown : undefined} tall className="col-span-3 @2xl:col-span-1 @2xl:row-span-2" />
        <Tile link={LinkAs} label={w.results.over} value={amount(main.over)} sub={people("over", main.overFor)} tone={main.over ? "over" : "none"} href={usageOf("over")} on={inUsage && params.get("result") === "over"} icon={main.over ? ArrowUp : undefined} className="col-span-3 @2xl:col-span-1" />
        <Tile link={LinkAs} label={w.step.completed} value={amount(n.completed)} sub={left.come > 0 ? (ended ? w.notDone : w.toCome)(amount(left.come)) : all(n.completed)} tone={n.completed ? "step" : "none"} href={logsOf("")} on={!inUsage && (params.get("view") ?? "all") === "all"} quiet className="col-span-2 @2xl:col-span-1" />
        <Tile link={LinkAs} label={w.step.used} value={amount(n.used)} {...toDo(w.toSubmit, left.submit, all(n.used))} tone={n.used || left.submit > 0 ? "step" : "none"} href={logsOf(submit)} on={!!submit && isOn(submit)} quiet className="col-span-2 @2xl:col-span-1" />
        <Tile link={LinkAs} label={w.step.approved} value={amount(n.approved)} {...toDo(w.toReview, left.review, all(n.approved))} tone={n.approved || left.review > 0 ? "approved" : "none"} href={logsOf(review)} on={isOn(review)} quiet className="col-span-2 @2xl:col-span-1" />
      </div>
      {rest.map((t) => (
        <p key={t.unit} className="text-sm text-secondary">
          {[w.also(w.unit[t.unit], f.number(t.numbers.scheduled, 2), f.number(t.numbers.authorized, 2)), t.short > 0 && w.short(f.number(t.short, 2)), t.over > 0 && w.over(f.number(t.over, 2))].filter(Boolean).join(", ")}
        </p>
      ))}
    </section>
  );

  function toDo(say: (n: string) => string, x: number, done: string): { sub: string; subShort?: string } {
    return x > 0 ? { sub: say(f.units(x >= 10 ? Math.round(x) : Math.round(x * 10) / 10, unit)), subShort: say(amount(x)) } : { sub: done };
  }
}

/** There is little room, so whole numbers from ten up; the Usage view has the exact ones. */
const brief = (f: FieldFormat, n: number) => f.number(n, n >= 10 ? 0 : 1);

interface TileProps {
  link: ElementType;
  label: string;
  value: string;
  sub: string;
  /** What it says where a tile is narrow. */
  subShort?: string;
  tone: keyof typeof TONE;
  /** The list it opens. */
  href: string;
  /** The list already shows it. */
  on?: boolean;
  icon?: typeof ArrowDown | undefined;
  /** Two rows high on a wide page, with who it is under the number. */
  tall?: boolean;
  /** On a phone there is room for the number only; a screen reader still hears the rest. */
  quiet?: boolean;
  className: string;
}

function Tile({ link: LinkAs, label, value, sub, subShort, tone, href, on = false, icon: Icon, tall = false, quiet = false, className }: TileProps) {
  const looks = `flex min-w-0 flex-col justify-between rounded-box py-2 @2xl:@max-4xl:px-2.5 @max-2xl:min-h-18 ${quiet ? "px-2.5 @2xl:px-3.5" : "px-3.5"} ${TONE[tone]} ${className}`;
  const under = `min-w-0 truncate text-xs ${quiet ? "@max-2xl:sr-only" : ""}`;
  const inside: ReactNode = (
    <>
      <span className="flex items-center gap-1 text-sm font-semibold">
        {Icon && <Icon aria-hidden className="size-4 flex-none" />}
        <span className="min-w-0 truncate">{label}</span>
        <ChevronRight aria-hidden className={`ms-auto flex-none ${quiet ? "size-3.5 @2xl:size-4" : "size-4"}`} />
      </span>
      <span className={`flex min-w-0 items-baseline gap-2 @2xl:@max-4xl:gap-1 ${tall ? "@2xl:flex-col @2xl:gap-1" : ""}`}>
        <span className={`leading-none font-semibold tracking-tight tabular-nums text-2xl ${tall ? "@2xl:text-4xl" : ""}`}>{value}</span>
        {sub && (
          <span className={`${under} ${tall ? "@2xl:max-w-full" : ""}`}>
            {subShort ? (
              <>
                <span className="@2xl:@max-4xl:hidden">{sub}</span>
                <span className="hidden @2xl:@max-4xl:inline">{subShort}</span>
              </>
            ) : (
              sub
            )}
          </span>
        )}
      </span>
    </>
  );
  return (
    <LinkAs href={href} scroll={false} aria-current={on ? "true" : undefined} className={`${looks} hover:brightness-97 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content`}>
      {inside}
    </LinkAs>
  );
}
