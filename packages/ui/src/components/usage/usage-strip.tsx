"use client";

import type { ElementType } from "react";
import { Badge, Card, Popover, PopoverContent, PopoverTrigger } from "@wizeworks/silicaui-react";
import { USAGE_CARDS, type UsageCard, type UsageLine, type UsageMonth, type UsageResult } from "@tendline/contracts";
import { usageTotals, type UsageTotal } from "@tendline/domain";
import type { FieldFormat, ListPageWords, UsageWords } from "@tendline/i18n";
import { ArrowDown, ArrowUp, ChevronDown, CircleCheck } from "../../icons";
import { barHref } from "../filter-bar/filter-bar";
import { UsageBars } from "./usage-facts";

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

/**
 * VISIT-31 (D-153, D-154): the month in one thin strip: everyone, the consultants, the supervisors. Authorized is the
 * target of each bar; the full part is used, the light part is still only scheduled. Short and over stand side by
 * side and open the Usage view on those rows. A name opens all five numbers. Where three do not fit, they stack.
 */
export function UsageStrip({ usage, app }: { usage: UsageMonth; app: UsageApp }) {
  const { words: w, f } = app;
  const every = usageRows(usage, app.params);
  return (
    <section aria-label={`${w.usage}, ${f.month(usage.month)}`} className="@container">
      <Card className="grid grid-cols-1 divide-y divide-base-300 overflow-clip @4xl:grid-cols-3 @4xl:divide-x @4xl:divide-y-0">
        {USAGE_CARDS.map((who) => {
          const rows = every.filter((r) => who === "all" || r.who === who);
          const totals = usageTotals(rows);
          const main = totals[0];
          return (
            // On a phone the chips need the whole first line, so "118 of 132" is beside the bar there, as on a laptop.
            <div key={who} role="group" aria-label={w.cards[who]} data-usage-card={who} className="flex min-w-0 flex-col justify-center gap-1 px-4 py-2">
              <div className="flex min-h-7 items-center gap-2">
                <Popover>
                  <PopoverTrigger>
                    <button type="button" className="-mx-1 inline-flex min-h-7 flex-none cursor-pointer items-center gap-1 rounded-field px-1 font-semibold hover:bg-base-200 max-sm:min-h-9">
                      {/* The list has every month; the numbers are one month's. */}
                      {who === "all" && app.params.get("month") === "all" && app.params.get("show") !== "usage" ? `${w.cards.all}, ${f.monthYear(usage.month)}` : w.cards[who]}
                      <ChevronDown aria-hidden className="size-4" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="start" sideOffset={8} className="w-85 max-w-[calc(100vw-2rem)]">
                    <div className="flex flex-col gap-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-semibold">{`${w.cards[who]}, ${f.month(usage.month)}`}</span>
                        {main && <span className="text-secondary">{w.unit[main.unit]}</span>}
                      </div>
                      {main ? <UsageBars numbers={main.numbers} words={w} f={f} /> : <p className="text-secondary">{w.noneAuthorized}</p>}
                      {totals.slice(1).map((o) => <p key={o.unit} className="text-sm text-secondary">{w.also(w.unit[o.unit], f.number(o.numbers.scheduled, 2), f.number(o.numbers.authorized, 2))}</p>)}
                    </div>
                  </PopoverContent>
                </Popover>
                {main && <Of total={main} words={w} f={f} className="@max-md:hidden @4xl:hidden" />}
                {main && <Against totals={totals} rows={rows} who={who} app={app} />}
              </div>
              {main ? (
                <div className="flex items-center gap-2.5">
                  <Bar total={main} />
                  <Of total={main} words={w} f={f} className="@md:@max-4xl:hidden" />
                </div>
              ) : (
                <span className="text-sm text-secondary">{w.noneAuthorized}</span>
              )}
            </div>
          );
        })}
      </Card>
    </section>
  );
}

/** There is little room, so whole numbers from ten up; the name opens the exact ones. */
const brief = (f: FieldFormat, n: number) => f.number(n, n >= 10 ? 0 : 1);

/** "118 of 132": scheduled of authorized. */
function Of({ total, words: w, f, className }: { total: UsageTotal; words: UsageWords; f: FieldFormat; className: string }) {
  const { scheduled, authorized } = total.numbers;
  return (
    <span title={`${w.step.scheduled}: ${f.number(scheduled, 2)}. ${w.step.authorized}: ${f.number(authorized, 2)}.`} className={`flex-none text-sm whitespace-nowrap text-secondary tabular-nums ${className}`}>
      {w.of(brief(f, scheduled), brief(f, authorized))}
    </span>
  );
}

function Bar({ total: { numbers: n } }: { total: UsageTotal }) {
  const most = Math.max(n.authorized, n.scheduled, 0.01);
  const at = (x: number) => `${(x / most) * 100}%`;
  return (
    <span aria-hidden className="relative h-2 min-w-0 flex-1 rounded-full bg-base-300">
      <span className="absolute inset-y-0 start-0 rounded-full bg-primary/35" style={{ width: at(n.scheduled) }} />
      <span className="absolute inset-y-0 start-0 rounded-full bg-primary" style={{ width: at(Math.min(n.used, n.scheduled)) }} />
      {n.scheduled > n.authorized && <span className="absolute -inset-y-0.5 w-0.5 bg-base-content" style={{ insetInlineStart: at(n.authorized) }} />}
    </span>
  );
}

/** How much is short and how much is over, each a way to who it is. */
function Against({ totals, rows, who, app }: { totals: UsageTotal[]; rows: UsageLine[]; who: UsageCard; app: UsageApp }) {
  const { words: w, f, link: LinkAs } = app;
  // The strip shows the first unit; days and visits beside it say theirs.
  const amount = (of: "short" | "over") => totals.filter((t) => t[of] > 0).map((t) => (t === totals[0] ? brief(f, t[of]) : f.units(t[of], t.unit))).join(", ");
  const short = amount("short");
  const over = amount("over");
  const chip = (result: UsageResult & ("short" | "over"), text: string, color: "warning" | "error", Icon: typeof ArrowDown) => (
    <LinkAs
      href={barHref(app.path, app.params, { show: "usage", result, who: who === "all" ? "" : who, view: "", month: app.params.get("month") === "all" ? "" : (app.params.get("month") ?? "") })}
      scroll={false}
      title={w.individuals(new Set(rows.filter((r) => r.result === result).map((r) => r.client.id)).size)}
      className="flex-none hover:underline"
    >
      <Badge variant="soft" color={color} className="gap-0.5 px-2 text-sm font-semibold whitespace-nowrap">
        <Icon aria-hidden className="size-3.5" />
        {text}
      </Badge>
    </LinkAs>
  );
  return (
    <span className="ms-auto flex min-w-0 flex-wrap justify-end gap-1">
      {short && chip("short", w.short(short), "warning", ArrowDown)}
      {over && chip("over", w.over(over), "error", ArrowUp)}
      {!short && !over && (
        <Badge variant="soft" color="success" className="gap-0.5 px-2 text-sm font-semibold whitespace-nowrap">
          <CircleCheck aria-hidden className="size-3.5" />
          {w.onTarget}
        </Badge>
      )}
    </span>
  );
}
