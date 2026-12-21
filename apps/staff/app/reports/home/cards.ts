// DASH-01 (D-106): the Reports home's cards, worked out from the months of
// numbers. Each card is a big number, the change on the months before, a graph,
// the same numbers as a table, and links to the reports behind it.
import { NO_REGION, type ReportName, type ReportTrends, type TrendPair } from "@tendline/contracts";
import type { Lang, StaffFormat, StaffWords, Terms } from "@tendline/i18n";
import { dollars } from "@/lib/format";
import { hours, minutesText, signed } from "@/lib/reports";

export type Tone = "good" | "bad" | "flat";
export interface Delta {
  text: string;
  tone: Tone;
  dir: "up" | "down" | "same";
}
/** How a value reads: on the axis, in the tooltip and in the table. */
export type ValueKind = "count" | "percent" | "cents" | "hours";
export interface Series {
  name: string;
  values: (number | null)[];
  /** The series' place in the theme's chart colors: fixed per thing shown, so a color never moves to another thing. */
  slot: number;
  /** The months before, drawn faint and dashed under the line. */
  ghost?: boolean;
}
export interface ChartSpec {
  kind: "line" | "bar";
  labels: string[];
  long: string[];
  series: Series[];
  value: ValueKind;
  stacked?: boolean;
  area?: boolean;
  /** A dashed line with its name, like the target. */
  ref?: { value: number; label: string };
  min?: number;
  max?: number;
  /** The last month is still under way: its bar is drawn lighter. */
  partialLast?: boolean;
}
export interface Card {
  id: string;
  section: "work" | "people" | "money" | "staff";
  wide?: boolean;
  title: string;
  big: string;
  sub: string;
  delta: Delta | null;
  chart: ChartSpec;
  /** Nothing to draw in these months. */
  empty: boolean;
  table: { head: string[]; rows: string[][] };
  notes: string[];
  links: { report: ReportName; href: string; label: string }[];
}

const sum = (xs: readonly (number | null)[]) => xs.reduce<number>((s, x) => s + (x ?? 0), 0);
const share = (part: number, whole: number) => (whole ? (part / whole) * 100 : null);
const pct = (v: number | null) => (v === null ? "–" : `${Math.round(v)}%`);
const allZero = (...pairs: TrendPair[]) => pairs.every((p) => [...p.now, ...p.before].every((v) => !v));
const ratio = (a: number[], b: number[]) => a.map((x, i) => share(x, b[i]!));

/** The change as a share of the months before; null when there was nothing before. */
function percentDelta(now: number, before: number, upGood: boolean | null): Delta | null {
  if (!before) return null;
  const r = Math.round(((now - before) / before) * 100);
  return { text: `${signed(r)}%`, tone: r === 0 || upGood === null ? "flat" : r > 0 === upGood ? "good" : "bad", dir: r > 0 ? "up" : r < 0 ? "down" : "same" };
}
/** The change in percentage points. */
function pointDelta(now: number | null, before: number | null, points: (s: string) => string): Delta | null {
  if (now === null || before === null) return null;
  const r = Math.round(now - before);
  return { text: points(signed(r)), tone: r === 0 ? "flat" : r > 0 ? "good" : "bad", dir: r > 0 ? "up" : r < 0 ? "down" : "same" };
}

export function valueText(kind: ValueKind, v: number | null): string {
  if (v === null) return "–";
  if (kind === "percent") return `${Math.round(v)}%`;
  if (kind === "cents") return dollars(v);
  if (kind === "hours") return hours(Math.round(v * 10) / 10);
  return v.toLocaleString("en-US");
}

export function buildCards(
  r: ReportTrends,
  compare: boolean,
  { t, terms, f, lang }: { t: StaffWords; terms: Terms; f: StaffFormat; lang: Lang },
  reports: readonly ReportName[],
): Card[] {
  const w = t.office.reports.home;
  const n = r.range;
  const last = r.now.months.length - 1;
  const labels = (months: string[], partial: boolean) => months.map((m, i) => `${f.monthShort(m)}${partial && i === months.length - 1 ? "*" : ""}`);
  const longs = (months: string[]) => months.map((m) => f.month(m));
  const x = labels(r.now.months, true);
  const long = longs(r.now.months);
  const under = [w.underWay(f.dateShort(r.now.to))];
  const link = (...names: ReportName[]) =>
    names.filter((k) => reports.includes(k)).map((k) => ({ report: k, href: k === "authorizations" ? `/reports/authorizations?days=${r.authorizations.days}` : `/reports/${k}`, label: terms.report[k] }));
  const d = <T,>(v: T) => (compare ? v : null);
  const regionName = (key: string) => (key === NO_REGION ? t.office.reports.hours.noRegion : key === "other" ? w.hours.otherRegions : key);
  const cards: Card[] = [];

  // Hours against target: each region's hours as a share of its target to date.
  {
    const hNow = r.hours.map((g) => g.hours.now);
    const tNow = r.hours.map((g) => g.target.now);
    const allNow = r.now.months.map((_, i) => sum(hNow.map((h) => h[i]!)));
    const shareNow = share(sum(allNow), sum(tNow.flat()));
    const shareBefore = share(sum(r.hours.flatMap((g) => g.hours.before)), sum(r.hours.flatMap((g) => g.target.before)));
    const series = r.hours.map((g, i) => ({ name: regionName(g.region), values: ratio(g.hours.now, g.target.now), slot: i }));
    const seen = series.flatMap((s) => s.values).filter((v): v is number => v !== null);
    cards.push({
      id: "hours",
      section: "work",
      wide: true,
      title: w.hours.title,
      big: hours(Math.round(sum(allNow) * 10) / 10),
      sub: w.hours.sub(pct(shareNow)),
      delta: d(pointDelta(shareNow, shareBefore, w.points)),
      chart: {
        kind: "line",
        labels: x,
        long,
        series,
        value: "percent",
        ref: { value: 100, label: w.hours.targetLine },
        min: Math.max(0, Math.floor((Math.min(100, ...seen) - 10) / 20) * 20),
        max: Math.ceil((Math.max(100, ...seen) + 10) / 20) * 20,
      },
      empty: !seen.length,
      table: {
        head: [w.month, ...series.map((s) => s.name), w.hours.all],
        rows: r.now.months.map((_, i) => [long[i]!, ...series.map((s) => pct(s.values[i]!)), hours(Math.round(allNow[i]! * 10) / 10)]),
      },
      notes: under,
      links: link("hours"),
    });
  }

  // Visits verified, by region.
  {
    const vNow = sum(r.verification.flatMap((g) => g.visits.now));
    const okNow = sum(r.verification.flatMap((g) => g.verified.now));
    const vBefore = sum(r.verification.flatMap((g) => g.visits.before));
    const okBefore = sum(r.verification.flatMap((g) => g.verified.before));
    const series = r.verification.map((g, i) => ({ name: regionName(g.region), values: ratio(g.verified.now, g.visits.now), slot: i }));
    cards.push({
      id: "verification",
      section: "work",
      title: w.verification.title,
      big: pct(share(okNow, vNow)),
      sub: w.verification.sub,
      delta: d(pointDelta(share(okNow, vNow), share(okBefore, vBefore), w.points)),
      chart: { kind: "line", labels: x, long, series, value: "percent", min: 0, max: 100 },
      empty: !vNow,
      table: { head: [w.month, ...series.map((s) => s.name)], rows: r.now.months.map((_, i) => [long[i]!, ...series.map((s) => pct(s.values[i]!))]) },
      notes: [],
      links: link("verification"),
    });
  }

  // Reports due: met on time, and late.
  if (r.deadlines) {
    const on = sum(r.deadlines.onTime.now);
    const late = sum(r.deadlines.late.now);
    const before = share(sum(r.deadlines.onTime.before), sum(r.deadlines.onTime.before) + sum(r.deadlines.late.before));
    cards.push({
      id: "deadlines",
      section: "work",
      title: w.deadlines.title,
      big: pct(share(on, on + late)),
      sub: w.deadlines.sub(on, on + late),
      delta: d(pointDelta(share(on, on + late), before, w.points)),
      chart: {
        kind: "bar",
        stacked: true,
        labels: x,
        long,
        value: "count",
        partialLast: true,
        series: [
          { name: w.deadlines.onTime, values: r.deadlines.onTime.now, slot: 0 },
          { name: w.deadlines.late, values: r.deadlines.late.now, slot: 1 },
        ],
      },
      empty: allZero(r.deadlines.onTime, r.deadlines.late),
      table: { head: [w.month, w.deadlines.onTime, w.deadlines.late], rows: r.now.months.map((_, i) => [long[i]!, String(r.deadlines!.onTime.now[i]), String(r.deadlines!.late.now[i])]) },
      notes: under,
      links: link("deadlines"),
    });
  }

  // Referrals received, and how long the first answer took.
  {
    const got = sum(r.referrals.received.now);
    const answered = sum(r.referrals.answered.now);
    const minutes = sum(r.referrals.answerMinutes.now);
    const avgNow = answered ? Math.round(minutes / answered) : null;
    const beforeAnswered = sum(r.referrals.answered.before);
    const avgBefore = beforeAnswered ? Math.round(sum(r.referrals.answerMinutes.before) / beforeAnswered) : null;
    const change = avgNow !== null && avgBefore !== null && compare ? avgNow - avgBefore : null;
    cards.push({
      id: "referrals",
      section: "people",
      title: w.referrals.title,
      big: got.toLocaleString("en-US"),
      sub: avgNow === null ? w.referrals.subNone : w.referrals.sub(minutesText(avgNow, lang)),
      delta: d(percentDelta(got, sum(r.referrals.received.before), null)),
      chart: { kind: "bar", labels: x, long, value: "count", partialLast: true, series: [{ name: w.referrals.received, values: r.referrals.received.now, slot: 0 }] },
      empty: allZero(r.referrals.received),
      table: {
        head: [w.month, w.referrals.received, w.referrals.answer],
        rows: r.now.months.map((_, i) => {
          const a = r.referrals.answered.now[i]!;
          return [long[i]!, String(r.referrals.received.now[i]), a ? minutesText(Math.round(r.referrals.answerMinutes.now[i]! / a), lang) : "–"];
        }),
      },
      notes: [...(change === null ? [] : [w.referrals.answerChange(`${change > 0 ? "+" : change < 0 ? "−" : ""}${minutesText(Math.abs(change), lang)}`, n)]), ...under],
      links: link("referrals"),
    });
  }

  // Authorizations ending: weeks ahead, whatever the range.
  {
    const a = r.authorizations;
    const weeks = a.weeks.map((day) => f.dateShort(day));
    cards.push({
      id: "authorizations",
      section: "people",
      title: w.authorizations.title,
      big: String(a.endingSoon),
      sub: w.authorizations.sub(a.days, a.notAskedSoon),
      delta: null,
      chart: {
        kind: "bar",
        stacked: true,
        labels: weeks,
        long: weeks.map((day) => `${w.authorizations.week} ${day}`),
        value: "count",
        series: [
          { name: w.authorizations.asked, values: a.asked, slot: 0 },
          { name: w.authorizations.notAsked, values: a.notAsked, slot: 1 },
        ],
      },
      empty: sum(a.asked) + sum(a.notAsked) === 0,
      table: { head: [w.authorizations.week, w.authorizations.asked, w.authorizations.notAsked], rows: weeks.map((day, i) => [day, String(a.asked[i]), String(a.notAsked[i])]) },
      notes: [w.authorizations.note],
      links: link("authorizations"),
    });
  }

  // Incidents by kind: the three most common kinds keep their colors, every other kind is one.
  if (r.incidents) {
    const kinds = r.incidents.map((k, i) => ({
      name: k.kind === null ? w.incidents.other : (k.kind.name?.[lang] ?? k.kind.name?.en ?? (k.kind.code ? terms.incidentKind[k.kind.code] : w.incidents.other)),
      values: k.count.now,
      slot: i,
    }));
    const total = sum(r.incidents.flatMap((k) => k.count.now));
    cards.push({
      id: "incidents",
      section: "people",
      title: w.incidents.title,
      big: total.toLocaleString("en-US"),
      sub: w.incidents.sub,
      delta: d(percentDelta(total, sum(r.incidents.flatMap((k) => k.count.before)), null)),
      chart: { kind: "bar", stacked: true, labels: x, long, value: "count", partialLast: true, series: kinds },
      empty: allZero(...r.incidents.map((k) => k.count)),
      table: { head: [w.month, ...kinds.map((k) => k.name)], rows: r.now.months.map((_, i) => [long[i]!, ...kinds.map((k) => String(k.values[i]))]) },
      notes: under,
      links: link("incidents"),
    });
  }

  // Crisis calls, with the months before as a faint line.
  {
    const calls = r.crisis.calls;
    cards.push({
      id: "crisis",
      section: "people",
      title: w.crisis.title,
      big: sum(calls.now).toLocaleString("en-US"),
      sub: w.crisis.sub,
      delta: d(percentDelta(sum(calls.now), sum(calls.before), null)),
      chart: {
        kind: "line",
        area: true,
        labels: x,
        long,
        value: "count",
        min: 0,
        series: [
          { name: compare ? w.crisis.these : w.crisis.calls, values: calls.now, slot: 0 },
          ...(compare ? [{ name: w.crisis.before(n), values: calls.before, slot: 0, ghost: true }] : []),
        ],
      },
      empty: allZero(calls),
      table: {
        head: [w.month, w.crisis.calls, ...(compare ? [w.crisis.before(n)] : [])],
        rows: r.now.months.map((_, i) => [long[i]!, String(calls.now[i]), ...(compare ? [`${f.monthYear(r.before.months[i]!)}: ${calls.before[i]}`] : [])]),
      },
      notes: under,
      links: link("crisis"),
    });
  }

  // Billing: ended months, paid and waiting to be paid.
  {
    const b = r.billing;
    const billed = (p: "now" | "before") => sum(b.paidCents[p]) + sum(b.shortCents[p]) + sum(b.awaitingCents[p]);
    const short = sum(b.shortCents.now);
    const bx = labels(b.now.months, false);
    const blong = longs(b.now.months);
    cards.push({
      id: "billing",
      section: "money",
      wide: true,
      title: w.billing.title,
      big: dollars(sum(b.awaitingCents.now)),
      sub: w.billing.sub(dollars(billed("now")), n) + (short ? w.billing.short(dollars(short)) : ""),
      delta: d(percentDelta(billed("now"), billed("before"), null)),
      chart: {
        kind: "bar",
        stacked: true,
        labels: bx,
        long: blong,
        value: "cents",
        min: 0,
        series: [
          { name: w.billing.paid, values: b.paidCents.now, slot: 0 },
          { name: w.billing.waiting, values: b.awaitingCents.now, slot: 1 },
        ],
      },
      empty: allZero(b.paidCents, b.awaitingCents),
      table: { head: [w.month, w.billing.paid, w.billing.waiting], rows: b.now.months.map((_, i) => [blong[i]!, dollars(b.paidCents.now[i]!), dollars(b.awaitingCents.now[i]!)]) },
      notes: [w.billing.note],
      links: link("billing"),
    });
  }

  // Supervision: the share of people who met the target each month.
  if (r.supervision) {
    const s = r.supervision;
    const shares = ratio(s.met.now, s.people.now);
    cards.push({
      id: "supervision",
      section: "staff",
      title: w.supervision.title,
      big: pct(share(sum(s.met.now), sum(s.people.now))),
      sub: w.supervision.sub(s.met.now[last]!, s.people.now[last]!),
      delta: d(pointDelta(share(sum(s.met.now), sum(s.people.now)), share(sum(s.met.before), sum(s.people.before)), w.points)),
      chart: { kind: "bar", labels: x, long, value: "percent", min: 0, max: 100, partialLast: true, series: [{ name: w.supervision.met, values: shares, slot: 0 }] },
      empty: sum(s.people.now) === 0,
      table: { head: [w.month, w.supervision.met], rows: r.now.months.map((_, i) => [long[i]!, `${s.met.now[i]} / ${s.people.now[i]} · ${pct(shares[i]!)}`]) },
      notes: [w.supervision.note],
      links: link("supervision"),
    });
  }

  // Training: the share of open assignments done at the end of each month; credentials as of today.
  {
    const tr = r.training;
    const now = ratio(tr.done.now, tr.assigned.now);
    const before = ratio(tr.done.before, tr.assigned.before);
    cards.push({
      id: "training",
      section: "staff",
      title: w.training.title,
      big: pct(now[last] ?? null),
      sub: w.training.sub(tr.expired, tr.expiring),
      delta: d(pointDelta(now[last] ?? null, before[last] ?? null, w.points)),
      chart: {
        kind: "line",
        area: true,
        labels: x,
        long,
        value: "percent",
        min: 0,
        max: 100,
        series: [
          { name: compare ? w.crisis.these : w.training.done, values: now, slot: 0 },
          ...(compare ? [{ name: w.crisis.before(n), values: before, slot: 0, ghost: true }] : []),
        ],
      },
      empty: sum(tr.assigned.now) === 0,
      table: { head: [w.month, w.training.done], rows: r.now.months.map((_, i) => [long[i]!, `${tr.done.now[i]} / ${tr.assigned.now[i]} · ${pct(now[i]!)}`]) },
      notes: [],
      links: link("training", "credentials"),
    });
  }

  return cards;
}
