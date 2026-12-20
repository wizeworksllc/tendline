// GOAL-04, VISIT-23: the consultant app's goal chart names its lines where they end, so it needs no key.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GoalChart } from "@tendline/ui/goal-chart";
import { fieldFormat, fieldWords, terms } from "@tendline/i18n";
import { goalAmount } from "@/lib/visit-record";

const t = fieldWords("en");
const f = fieldFormat("en");
const day = (n: number) => `2026-11-${String(n).padStart(2, "0")}`;
const chart = (changes: { on: string; kind: "target" | "paused" }[], last = 60) =>
  renderToStaticMarkup(
    <GoalChart
      name="Asks for a break"
      points={[{ day: day(1), value: 30, of: 10 }, { day: day(30), value: last, of: 10 }]}
      changes={changes}
      target={80}
      direction="at_least"
      method="trials"
      from={day(1)}
      to={day(30)}
      words={t.clients.goals.chart}
      terms={terms("en")}
      date={f.monthDay}
      dateShort={f.monthDay}
      ends={t.clients.goals.chart.target}
      amount={(v) => goalAmount("trials", v, { t, f })}
      onPick={() => {}}
    />,
  );
/** The words drawn in the chart, in order. */
const drawn = (html: string) => [...html.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);

describe("the consultant app's goal chart", () => {
  it("VISIT-23 names the target and the last value at their lines, and keeps the readout out of the card", () => {
    const html = chart([]);
    expect(drawn(html)).toEqual(expect.arrayContaining(["Target", "60%", "Nov 1", "Nov 30"]));
    expect(html).not.toContain("aria-live");
  });

  it("VISIT-23 names a change of target, and leaves out a name that would run into the one before", () => {
    expect(drawn(chart([{ on: day(15), kind: "target" }]))).toContain("New target");
    const close = chart([{ on: day(15), kind: "target" }, { on: day(16), kind: "paused" }]);
    expect(drawn(close)).not.toContain("Paused");
    expect(close).toContain("Nov 16 · Paused");
  });

  it("VISIT-23 the last value's name steps aside when it would sit on the target's", () => {
    const y = (html: string, word: string) => Number(new RegExp(`<text[^>]* y="([\\d.]+)"[^>]*>${word}</text>`).exec(html)![1]);
    expect(Math.abs(y(chart([], 80), "80%") - y(chart([], 80), "Target"))).toBeGreaterThanOrEqual(16);
  });
});
