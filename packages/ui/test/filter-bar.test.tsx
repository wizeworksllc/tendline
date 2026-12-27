// VISIT-32 (D-154): one place to filter a list, and the pill for what needs a look.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { listPageWords } from "@tendline/i18n";
import { ALL_MONTHS, barHref, FilterBar, SEGMENT, type BarFilter } from "../src/components/filter-bar/filter-bar";
import { Tag, Users } from "../src/icons";

const filters: BarFilter[] = [
  { key: "show", label: "Show", icon: Users, menu: true, options: [{ value: "", label: "Logs" }, { value: "usage", label: "Usage" }] },
  { key: "service", label: "Service", icon: Tag, options: [{ value: "", label: "All services" }, { value: "fbs", label: "Focus Based Services" }] },
];
const bar = (address: string, month = "2026-12") =>
  renderToStaticMarkup(
    <FilterBar
      path="/approvals"
      params={new URLSearchParams(address)}
      navigate={() => {}}
      words={listPageWords("en").bar}
      filters={filters}
      month={{ value: month, now: "2026-12", all: true, name: (m) => `name ${m}`, short: (m) => `short ${m}` }}
      show="Show 3 logs"
    >
      <button type="button" className={SEGMENT}>Cards</button>
    </FilterBar>,
  );

describe("VISIT-32 FilterBar", () => {
  it("VISIT-32 a change keeps the other filters, drops an empty one and starts again at page 1", () => {
    const now = new URLSearchParams("service=fbs&view=review&page=3");
    expect(barHref("/approvals", now, { service: "", month: "2026-11" })).toBe("/approvals?view=review&month=2026-11");
    expect(barHref("/approvals", now, { service: "", view: "" })).toBe("/approvals");
    expect(now.get("page")).toBe("3");
  });

  it("VISIT-32 shows a tag with its own X only for a filter that is on, and Clear only then", () => {
    const w = listPageWords("en").bar;
    expect(bar("")).not.toContain(w.remove("Focus Based Services"));
    expect(bar("")).not.toContain(`>${w.clear}<`);
    // Which list shows is not a filter: always there, never removed.
    expect(bar("")).toContain(w.change("Show", "Logs"));
    expect(bar("show=usage")).not.toContain(`>${w.clear}<`);
    expect(bar("service=fbs")).toContain(w.remove("Focus Based Services"));
    expect(bar("service=fbs")).toContain(`>${w.clear}<`);
  });

  it("VISIT-32 a month has arrows; All months has none", () => {
    const w = listPageWords("en").bar;
    expect(bar("")).toContain(w.monthBefore);
    expect(bar("month=all", ALL_MONTHS)).not.toContain(w.monthBefore);
    expect(bar("month=all", ALL_MONTHS)).toContain(w.allMonths);
  });

  it("VISIT-32 Filters and the view buttons are joined on after the box, never in it", () => {
    const out = bar("");
    const box = out.indexOf(listPageWords("en").bar.add);
    const cards = out.indexOf(">Cards<");
    expect(box).toBeGreaterThan(0);
    expect(cards).toBeGreaterThan(box);
    // Filters is always last, at the bar's right end.
    expect(out.lastIndexOf(`>${listPageWords("en").bar.filters}<`)).toBeGreaterThan(cards);
  });
});
