// D-173: turns the API's numbers into what the large chart draws: every word,
// amount and height is worked out here, on the server, so the chart itself only
// picks a number and a day. Pure, so the tests check it without a browser.
import type { BoardMetric, BoardSeries, BoardTrend } from "@tendline/contracts";
import type { FieldFormat, TodayBoardWords } from "@tendline/i18n";

export interface HeroTab {
  key: BoardMetric;
  label: string;
  total: string;
  change: string;
  /** Where the number comes from. */
  open: { href: string; label: string };
  /** The value axis, from 0 up. */
  ticks: string[];
  /** Each point's height, 0 to 1; null where there is nothing to measure. */
  now: (number | null)[];
  before: (number | null)[];
  nowText: string[];
  beforeText: string[];
}

export interface HeroData {
  tabs: HeroTab[];
  /** Each point's day in full, for the bar under the chart. */
  days: string[];
  /** The day axis: where, 0 to 1, and what. */
  axis: { at: number; text: string }[];
  nowLabel: string;
  beforeLabel: string;
}

const LINES = 4;

/** A round step so that `lines` of them hold the largest value: 1, 2, 2.5 or 5 times a power of ten. */
export function roundStep(max: number, lines = LINES, whole = false): number {
  const rough = max / lines || 0;
  if (rough <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= rough - 1e-9) ?? rough;
  return whole ? Math.max(1, Math.ceil(step)) : step;
}

function changeOf(s: BoardSeries, w: TodayBoardWords, f: FieldFormat): string {
  if (s.total === null || !s.totalBefore) return w.noBefore;
  if (s.metric === "on_time") {
    const points = s.total - s.totalBefore;
    return points === 0 ? w.same : points > 0 ? w.upPoints(points) : w.downPoints(-points);
  }
  const share = Math.round(((s.total - s.totalBefore) / s.totalBefore) * 100);
  return share === 0 ? w.same : share > 0 ? w.up(f.number(share)) : w.down(f.number(-share));
}

/** Large amounts lose their tenths: 1,242 and 107.5. */
const amount = (n: number, f: FieldFormat) => f.number(n, Math.abs(n) >= 1000 ? 0 : 1);

export function heroData(trend: BoardTrend, words: TodayBoardWords, f: FieldFormat, links: Partial<Record<BoardMetric, { href: string; label?: string }>>): HeroData {
  const said = (metric: BoardMetric, n: number | null) =>
    n === null ? words.none : metric === "on_time" ? words.percent(n) : metric === "billed" ? words.dollars(f.number(n)) : metric === "hours" ? words.hours(amount(n, f)) : metric === "miles" ? f.number(n) : amount(n, f);
  const tabs = trend.series.map((s): HeroTab => {
    const step = s.metric === "on_time" ? 100 / LINES : roundStep(Math.max(...[...s.now, ...s.before].map((n) => n ?? 0)), LINES, s.metric === "visits");
    const top = step * LINES;
    return {
      key: s.metric,
      label: words.metric[s.metric],
      total: s.metric === "hours" && s.total !== null ? amount(s.total, f) : said(s.metric, s.total),
      change: changeOf(s, words, f),
      open: { href: links[s.metric]?.href ?? "", label: links[s.metric]?.label ?? words.open[s.metric] },
      ticks: Array.from({ length: LINES + 1 }, (_, i) => (s.metric === "on_time" ? words.percent(i * step) : s.metric === "billed" ? words.dollars(f.number(i * step)) : f.number(i * step, 1))),
      now: s.now.map((n) => (n === null ? null : n / top)),
      before: s.before.map((n) => (n === null ? null : n / top)),
      nowText: s.now.map((n) => said(s.metric, n)),
      beforeText: s.before.map((n) => said(s.metric, n)),
    };
  });
  const last = trend.days.length - 1;
  const marks = trend.range === 7 ? [0, 2, 4, last] : [0, 1, 2, 3, 4].map((i) => Math.round((last * i) / 4));
  return {
    tabs: tabs.filter((t) => t.open.href),
    days: trend.days.map((d) => (trend.range === 364 ? words.week(f.monthDay(d)) : f.label(f.shortDay(d)))),
    axis: marks.map((i) => ({ at: i / last, text: f.monthDay(trend.days[i]!) })),
    nowLabel: words.now[trend.range],
    beforeLabel: words.before[trend.range],
  };
}
