"use client";

import { useId, useState, type ElementType } from "react";
import { Button, Card, Heading, Label, NativeSelect } from "@wizeworks/silicaui-react";
import { USAGE_CARDS, type UsageCard, type UsageMonth, type UsageResult } from "@tendline/contracts";
import { nextMonth, previousMonth, usageTotals, type UsageTotal } from "@tendline/domain";
import type { FieldFormat, UsageWords } from "@tendline/i18n";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, CircleCheck } from "../../icons";
import { daysLeftIn, UsageBars } from "./usage-facts";

/** What each app gives these parts: its list's address and query, its router, its link, its words. */
export interface UsageApp {
  path: string;
  params: URLSearchParams;
  navigate: (href: string) => void;
  link: ElementType;
  words: UsageWords;
  f: FieldFormat;
}

/** The list's address with these changes. A page of the logs is not a page of anything else. */
export function usageHref(app: Pick<UsageApp, "path" | "params">, changes: Record<string, string>): string {
  const q = new URLSearchParams(app.params);
  q.delete("page");
  for (const [k, v] of Object.entries(changes)) {
    if (v) q.set(k, v);
    else q.delete(k);
  }
  return q.size ? `${app.path}?${q}` : app.path;
}

const monthNumber = (month: string) => Number(month.slice(5));

/** VISIT-31: which month the cards and the Usage view are about: one step back or on, or any month and year. */
export function UsageMonthBar({ month, today, app }: { month: string; today: string; app: UsageApp }) {
  const { words: w, f } = app;
  const id = useId();
  const now = today.slice(0, 7);
  const go = (to: string) => app.navigate(usageHref(app, { month: to === now ? "" : to }));
  const year = Number(month.slice(0, 4));
  const thisYear = Number(today.slice(0, 4));
  const years = [...new Set([...Array.from({ length: 6 }, (_, i) => thisYear - 3 + i), year])].sort((a, b) => a - b);
  const monthName = (n: number) => f.label(f.month(`2026-${String(n).padStart(2, "0")}`).replace(/( de)? 2026$/, ""));
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex items-baseline gap-3" aria-live="polite">
        <Heading level={2} size={5}>{f.label(f.month(month))}</Heading>
        {month === now && <span className="text-sm text-secondary">{w.daysLeft(daysLeftIn(today))}</span>}
      </div>
      <div className="flex items-center gap-2">
        <Button variant="ghost" shape="square" aria-label={w.before} onClick={() => go(previousMonth(month))}>
          <ChevronLeft aria-hidden />
        </Button>
        <Label htmlFor={`${id}-m`} className="sr-only">{w.month}</Label>
        <NativeSelect id={`${id}-m`} value={monthNumber(month)} onChange={(e) => go(`${year}-${e.target.value.padStart(2, "0")}`)} className="w-auto max-sm:hidden">
          {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{monthName(i + 1)}</option>)}
        </NativeSelect>
        <Label htmlFor={`${id}-y`} className="sr-only">{w.year}</Label>
        <NativeSelect id={`${id}-y`} value={year} onChange={(e) => go(`${e.target.value}-${month.slice(5)}`)} className="w-auto max-sm:hidden">
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </NativeSelect>
        <Button variant="ghost" shape="square" aria-label={w.after} onClick={() => go(nextMonth(month))}>
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </div>
  );
}

/**
 * VISIT-31 (D-153): the month at the top of Service logs: everyone, the consultants, the supervisors. Authorized is the
 * target; what is short and what is over stand side by side, and each opens the Usage view on those rows. Where three
 * do not fit (a phone, or beside an open panel) one card shows, and its first line chooses which.
 */
export function UsageCards({ usage, app }: { usage: UsageMonth; app: UsageApp }) {
  const [shown, setShown] = useState<UsageCard>("all");
  const id = useId();
  const { words: w } = app;
  return (
    <div className="@container">
    <div className="grid grid-cols-1 gap-4 @4xl:grid-cols-3">
      {USAGE_CARDS.map((who) => {
        const rows = usage.rows.filter((r) => who === "all" || r.who === who);
        const [main, ...others] = usageTotals(rows);
        const people = (result: UsageResult) => new Set(rows.filter((r) => r.result === result).map((r) => r.client.id)).size;
        return (
          <Card key={who} role="group" aria-label={w.cards[who]} data-usage-card={who} className={`min-w-0 overflow-clip ${who === shown ? "" : "@max-4xl:hidden"}`}>
            <div className="flex flex-auto flex-col gap-3 px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <Heading level={3} size={6} className="@max-4xl:hidden">{w.cards[who]}</Heading>
                <Label htmlFor={`${id}-${who}`} className="sr-only">{w.card}</Label>
                <NativeSelect id={`${id}-${who}`} value={shown} onChange={(e) => setShown(e.target.value as UsageCard)} className="w-auto @4xl:hidden">
                  {USAGE_CARDS.map((c) => <option key={c} value={c}>{w.cards[c]}</option>)}
                </NativeSelect>
                {main && <span className="text-sm text-secondary">{w.unit[main.unit]}</span>}
              </div>
              {main ? <UsageBars numbers={main.numbers} words={w} f={app.f} /> : <p className="text-secondary">{w.noneAuthorized}</p>}
              {others.map((o) => <p key={o.unit} className="text-sm text-secondary">{w.also(w.unit[o.unit], app.f.number(o.numbers.scheduled, 2), app.f.number(o.numbers.authorized, 2))}</p>)}
            </div>
            {main && <Against totals={[main, ...others]} people={people} who={who} app={app} />}
          </Card>
        );
      })}
    </div>
    </div>
  );
}

/** The foot of a card: how much is short, how much is over, and for how many people. */
function Against({ totals, people, who, app }: { totals: UsageTotal[]; people: (result: UsageResult) => number; who: UsageCard; app: UsageApp }) {
  const { words: w, f, link: LinkAs } = app;
  // The card's own unit is in its corner; days and visits beside it say theirs.
  const amount = (of: "short" | "over") => totals.filter((t) => t[of] > 0).map((t) => (t === totals[0] ? f.number(t[of], 2) : f.units(t[of], t.unit))).join(", ");
  const short = amount("short");
  const over = amount("over");
  if (!short && !over) {
    return (
      <p className="flex min-h-15 items-center gap-2 bg-success/15 px-5 py-2.5 font-semibold">
        <CircleCheck aria-hidden className="size-4" />
        {w.onTarget}
      </p>
    );
  }
  const part = (result: "short" | "over", text: string, tone: string, Icon: typeof ArrowDown) => (
    <LinkAs href={usageHref(app, { show: "usage", result, who: who === "all" ? "" : who, view: "" })} scroll={false} className={`flex min-h-15 min-w-0 flex-1 items-center gap-2 px-5 py-2.5 hover:underline ${tone}`}>
      <Icon aria-hidden className="size-4 flex-none" />
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold">{text}</span>
        <span className="text-sm">{w.individuals(people(result))}</span>
      </span>
    </LinkAs>
  );
  return (
    <div className="flex">
      {short && part("short", w.short(short), "bg-warning/20", ArrowDown)}
      {over && part("over", w.over(over), "bg-error/15", ArrowUp)}
    </div>
  );
}
