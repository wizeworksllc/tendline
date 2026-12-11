// PLAT-07: carry an agency's holidays into the next year. A holiday whose name
// is a known US or California holiday gets that year's date by its rule;
// any other keeps its month and day. A date that falls on a weekend moves to
// the weekday it is observed on.

type Rule =
  /** The same date each year. `before`: a weekend moves to the Friday, never the Monday. */
  | { month: number; day: number; before?: boolean }
  /** The nth weekday of the month (nth -1 is the last), plus days after it. */
  | { month: number; weekday: number; nth: number; plus?: number };

const RULES: Record<string, Rule> = {
  "new year's day": { month: 1, day: 1 },
  "martin luther king jr. day": { month: 1, weekday: 1, nth: 3 },
  "presidents' day": { month: 2, weekday: 1, nth: 3 },
  "washington's birthday": { month: 2, weekday: 1, nth: 3 },
  "cesar chavez day": { month: 3, day: 31 },
  "memorial day": { month: 5, weekday: 1, nth: -1 },
  juneteenth: { month: 6, day: 19 },
  "independence day": { month: 7, day: 4 },
  "labor day": { month: 9, weekday: 1, nth: 1 },
  "columbus day": { month: 10, weekday: 1, nth: 2 },
  "indigenous peoples' day": { month: 10, weekday: 1, nth: 2 },
  "veterans day": { month: 11, day: 11 },
  thanksgiving: { month: 11, weekday: 4, nth: 4 },
  "thanksgiving day": { month: 11, weekday: 4, nth: 4 },
  "day after thanksgiving": { month: 11, weekday: 4, nth: 4, plus: 1 },
  "christmas eve": { month: 12, day: 24, before: true },
  "christmas day": { month: 12, day: 25 },
  "new year's eve": { month: 12, day: 31, before: true },
};

const OBSERVED = / \(observed\)$/i;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (year: number, month: number, day: number) => new Date(Date.UTC(year, month - 1, day));

/** The name a rule is found by: lower case, plain letters, no "(observed)". */
const key = (name: string) =>
  name
    .replace(OBSERVED, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’`]/g, "'")
    .trim()
    .toLowerCase();

/**
 * A weekend date moved to the weekday it is observed on: Saturday to Friday,
 * Sunday to Monday (or Friday). A copy stays in its year, so a Saturday
 * January 1 is observed on Monday the 3rd, not on the last day of the year before.
 */
function observe(d: Date, before = false): Date {
  const w = d.getUTCDay();
  const shift = (days: number) => new Date(d.getTime() + days * 86_400_000);
  if (w === 6) return shift(-1).getUTCFullYear() === d.getUTCFullYear() ? shift(-1) : shift(2);
  if (w === 0) return shift(before ? -2 : 1);
  return d;
}

function onRule(rule: Rule, year: number): { actual: Date; observed: Date } {
  if ("day" in rule) {
    const actual = utc(year, rule.month, rule.day);
    return { actual, observed: observe(actual, rule.before) };
  }
  let d: Date;
  if (rule.nth > 0) {
    d = utc(year, rule.month, 1);
    d = new Date(d.getTime() + (((rule.weekday - d.getUTCDay() + 7) % 7) + (rule.nth - 1) * 7) * 86_400_000);
  } else {
    d = utc(year, rule.month + 1, 0);
    d = new Date(d.getTime() - ((d.getUTCDay() - rule.weekday + 7) % 7) * 86_400_000);
  }
  d = new Date(d.getTime() + (rule.plus ?? 0) * 86_400_000);
  return { actual: d, observed: d };
}

export interface CopiedHoliday {
  day: string;
  name: string;
  /** The date last year. */
  from: string;
  /** True when no rule is known for the name, so the month and day were kept. Check these. */
  kept: boolean;
}

/**
 * Last year's holidays on their dates in `year`, by date, one per day. A day
 * that is kept "before" (Christmas Eve, New Year's Eve) steps back to the
 * weekday before when another holiday is observed on it.
 */
export function copyHolidays(last: readonly { day: string; name: string }[], year: number): CopiedHoliday[] {
  const out = new Map<string, CopiedHoliday>();
  const placed = last.map((h) => {
    const rule = RULES[key(h.name)];
    const base = h.name.replace(OBSERVED, "");
    if (!rule) {
      const [, m, d] = h.day.split("-").map(Number) as [number, number, number];
      const actual = utc(year, m, Math.min(d, new Date(Date.UTC(year, m, 0)).getUTCDate()));
      return { day: observe(actual), name: base, from: h.day, kept: true, before: false };
    }
    const { actual, observed } = onRule(rule, year);
    const name = iso(observed) === iso(actual) ? base : `${base} (observed)`;
    return { day: observed, name, from: h.day, kept: false, before: "day" in rule && rule.before === true };
  });
  // Days that cannot move go first, so a "before" day can step out of their way.
  for (const h of [...placed.filter((p) => !p.before), ...placed.filter((p) => p.before)]) {
    let d = h.day;
    while (h.before && out.has(iso(d))) d = observe(new Date(d.getTime() - 86_400_000), true);
    const day = iso(d);
    if (!out.has(day)) out.set(day, { day, name: h.name, from: h.from, kept: h.kept });
  }
  return [...out.values()].sort((a, b) => a.day.localeCompare(b.day));
}
