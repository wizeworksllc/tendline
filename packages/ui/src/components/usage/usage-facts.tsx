import { PageNote } from "../page-note/page-note";
import { AlertContent, AlertDescription, Badge, Table } from "@wizeworks/silicaui-react";
import { USAGE_STEPS, type UsageDetail, type UsageLine, type UsageNumbers, type UsageResult } from "@tendline/contracts";
import type { FieldFormat, UsageWords } from "@tendline/i18n";
import { AlertTriangle, ArrowDown, ArrowUp, CircleCheck } from "../../icons";
import { SidePanelRows, SidePanelSection } from "../side-panel/side-panel";

/** One colour, deeper with each step; the target is grey. */
const BAR = {
  authorized: "bg-secondary",
  scheduled: "bg-primary/35",
  completed: "bg-primary/65",
  used: "bg-primary",
  approved: "bg-[color-mix(in_oklab,var(--color-primary)_70%,black)]",
} as const;

/** The five numbers as bars on one scale. The line across each is the target. */
export function UsageBars({ numbers, words: w, f }: { numbers: UsageNumbers; words: UsageWords; f: FieldFormat }) {
  const most = Math.max(...USAGE_STEPS.map((s) => numbers[s]), 0.01);
  const at = (n: number) => `${(n / most) * 100}%`;
  return (
    <dl className="flex flex-col gap-2">
      {USAGE_STEPS.map((s) => (
        <div key={s} className="grid grid-cols-[6rem_minmax(0,1fr)_3.75rem] items-center gap-2 text-sm">
          <dt className="text-secondary">{w.step[s]}</dt>
          <span aria-hidden className="relative h-2 rounded-full bg-base-200">
            <span className={`absolute inset-y-0 start-0 rounded-full ${BAR[s]}`} style={{ width: at(numbers[s]) }} />
            {s !== "authorized" && numbers.authorized > 0 && <span className="absolute -inset-y-1 w-0.5 bg-base-content" style={{ insetInlineStart: `calc(${at(numbers.authorized)} - 2px)` }} />}
          </span>
          <dd className="text-end font-semibold tabular-nums">{f.number(numbers[s], 2)}</dd>
        </div>
      ))}
    </dl>
  );
}

const LOOK = {
  short: { color: "warning", Icon: ArrowDown },
  over: { color: "error", Icon: ArrowUp },
  on_track: { color: "success", Icon: CircleCheck },
} as const satisfies Record<UsageResult, unknown>;

/** "14 short", "2 over" or "On track", with its arrow, never colour alone. */
export function UsageBadge({ result, gap, words: w, f }: { result: UsageResult; gap: number; words: UsageWords; f: FieldFormat }) {
  const { color, Icon } = LOOK[result];
  return (
    <Badge color={color} variant="soft">
      <Icon aria-hidden />
      {result === "on_track" ? w.results.on_track : w[result](f.number(gap, 2))}
    </Badge>
  );
}

/** "14 short" where there is room for the number only: the arrow says which way, the words are for a screen reader. */
function Gap({ result, gap, words: w, f }: { result: "short" | "over"; gap: number; words: UsageWords; f: FieldFormat }) {
  const { Icon } = LOOK[result];
  const n = f.number(gap, 2);
  return (
    <span title={w[result](n)} className="inline-flex items-center gap-1">
      <Icon aria-hidden className="size-3.5" />
      <span aria-hidden>{n}</span>
      <span className="sr-only">{w[result](n)}</span>
    </span>
  );
}

/** The days of this month still to come, today with them. */
const daysLeftIn = (today: string) => new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0)).getUTCDate() - Number(today.slice(8)) + 1;

/** VISIT-31: one person's authorization, in the side panel: this month, every month so far, and how the target is worked out. */
export function UsageFacts({ usage, words: w, f }: { usage: UsageDetail; words: UsageWords; f: FieldFormat }) {
  const { row, authorization: a, months } = usage;
  const unit = row.service.unit;
  const total = (of: keyof UsageNumbers) => Math.round(months.reduce((n, m) => n + m.numbers[of], 0) * 100) / 100;
  const each = f.number(a.perMonth, 2);
  const people = row.staff.map((s) => s.name).join(", ");
  return (
    <>
      <SidePanelSection first title={f.label(f.month(usage.month))} action={<span className="text-sm text-secondary">{w.rowUnit[unit]}</span>}>
        <UsageBars numbers={row.numbers} words={w} f={f} />
        {row.result !== "on_track" && (
          <PageNote color={LOOK[row.result].color} icon={<AlertTriangle aria-hidden />}>
            <AlertContent>
              <AlertDescription>
                <strong className="font-semibold">{row.result === "short" ? w.shortBy(f.units(row.gap, unit)) : w.overBy(f.units(row.gap, unit))}</strong> {w.against(f.number(row.numbers.authorized, 2), f.number(row.numbers.scheduled, 2))}{usage.month === usage.today.slice(0, 7) && ` ${w.daysLeft(daysLeftIn(usage.today))}.`}
              </AlertDescription>
            </AlertContent>
          </PageNote>
        )}
      </SidePanelSection>
      {months.length > 0 && (
        <SidePanelSection title={w.byMonth}>
          <Table size="sm" className="[&_:is(th,td)]:px-1.5 [&_:is(th,td):first-child]:ps-0 [&_:is(th,td):last-child]:pe-0">
            <thead>
              <tr>
                <th scope="col">{w.month}</th>
                <th scope="col" className="text-end">{w.step.authorized}</th>
                <th scope="col" className="text-end">{w.step.scheduled}</th>
                <th scope="col" className="text-end">{w.step.used}</th>
                <th scope="col" className="text-end">{w.result}</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {months.map((m) => (
                <tr key={m.month}>
                  <th scope="row" className="whitespace-nowrap font-normal">{f.label(f.month(m.month).replace(/( de)? \d{4}$/, "")).slice(0, 3)}</th>
                  <td className="text-end">{f.number(m.numbers.authorized, 2)}</td>
                  <td className="text-end">{f.number(m.numbers.scheduled, 2)}</td>
                  <td className="text-end">{f.number(m.numbers.used, 2)}</td>
                  <td className={`whitespace-nowrap text-end ${m.result === "on_track" ? "text-secondary" : "font-semibold"}`}>{m.result === "on_track" ? "0" : <Gap result={m.result} gap={m.gap} words={w} f={f} />}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <th scope="row">{w.soFar}</th>
                <td className="text-end">{f.number(total("authorized"), 2)}</td>
                <td className="text-end">{f.number(total("scheduled"), 2)}</td>
                <td className="text-end">{f.number(total("used"), 2)}</td>
                <td />
              </tr>
            </tbody>
          </Table>
        </SidePanelSection>
      )}
      <SidePanelSection title={w.authorization}>
        <SidePanelRows
          rows={[
            { label: w.number, value: <span className="font-mono">{a.number}</span> },
            ...(a.unitsPeriod === "month"
              ? [
                  { label: w.unitsMonth, value: f.units(a.units, unit) },
                  { label: w.usedInTotal, value: f.units(total("used"), unit) },
                ]
              : [
                  { label: w.units, value: f.units(a.units, unit) },
                  { label: w.eachMonth, value: a.months === 1 ? w.oneMonth(f.units(a.units, unit)) : w.share(f.number(a.units, 2), f.number(a.months, 2), each) },
                  { label: w.usedInTotal, value: w.of(f.number(total("used"), 2), f.number(a.units, 2)) },
                ]),
            { label: w.staff, value: people || w.nobody },
          ]}
        />
      </SidePanelSection>
    </>
  );
}

/** Who does the visits, on one line: the first name in full, then how many more. */
export const staffLine = (row: Pick<UsageLine, "staff">, w: UsageWords) => (row.staff[0] ? row.staff[0].name + (row.staff.length > 1 ? w.andMore(row.staff.length - 1) : "") : w.nobody);
