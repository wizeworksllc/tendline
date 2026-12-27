// VISIT-31 (D-156): the colour tiles on top of Service logs. Made-up people only.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { UsageLine, UsageNumbers } from "@tendline/contracts";
import { fieldFormat, listPageWords, usageWords } from "@tendline/i18n";
import { UsageList } from "../src/components/usage/usage-list";
import { UsageTiles, type UsageApp } from "../src/components/usage/usage-tiles";

const line = (id: string, who: UsageLine["who"], n: Partial<UsageNumbers>, over: Partial<UsageLine> = {}): UsageLine => {
  const numbers = { authorized: 0, scheduled: 0, completed: 0, used: 0, approved: 0, ...n };
  const off = numbers.scheduled - numbers.authorized;
  return { id, client: { id, firstName: `First${id}`, lastName: "Fixture", uci: null }, service: { name: "S", code: "1", unit: "hour", kind: "fbs" }, who, staff: [], numbers, result: off < 0 ? "short" : off > 0 ? "over" : "on_track", gap: Math.abs(off), ...over };
};
const show = (rows: UsageLine[], q = "", logs = { submit: "todo", review: "review" } as { submit: string | null; review: string | null }, month = "2026-12") => {
  const app: UsageApp = { path: "/approvals", params: new URLSearchParams(q), navigate: () => {}, turn: () => {}, link: "a", words: usageWords("en"), listWords: listPageWords("en").list, f: fieldFormat("en") };
  return renderToStaticMarkup(<UsageTiles usage={{ month, today: "2026-12-23", rows }} app={app} name={(c) => c.firstName} logs={logs} />);
};
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const ana = line("1", "consultant", { authorized: 120, scheduled: 104, completed: 90, used: 86, approved: 80 });
const ben = line("2", "supervisor", { authorized: 12, scheduled: 14, completed: 8, used: 8, approved: 7 });

describe("VISIT-31 D-156 the usage tiles", () => {
  it("VISIT-31 names the one who is short and the one who is over, and never lets one hide the other", () => {
    const out = text(show([ana, ben]));
    expect(out).toContain("Hours scheduled 118 of 132 authorized");
    expect(out).toContain("Short 16 First1");
    expect(out).toContain("Over 2 First2");
    expect(out).toContain("Completed 98 20 to come");
    expect(out).toContain("4 hours to submit");
    expect(out).toContain("7 hours to review");
  });

  it("VISIT-31 changes every tile with whose hours they show, and keeps the choice in what a tile opens", () => {
    const html = show([ana, ben], "who=supervisor");
    const out = text(html);
    expect(out).toContain("Hours scheduled 14 of 12 authorized");
    expect(out).toContain("Total 118 Consultants 104 Supervisors 14");
    expect(out).toContain("Short 0 Nobody");
    expect(html).toContain("who=supervisor&amp;show=usage&amp;result=over");
  });

  it("VISIT-31 says how many people when there is more than one", () => {
    expect(text(show([ana, { ...ana, id: "3", client: { ...ana.client, id: "3" } }]))).toContain("Short 32 2 individuals");
  });

  const opens = (html: string) => [...html.matchAll(/<a href="([^"]*)"/g)].map((m) => m[1]!.replaceAll("&amp;", "&"));
  it("VISIT-31 D-157 every tile opens a list, a grey one too", () => {
    expect(opens(show([ana, ben], "service=fbs&view=sent_back"))).toEqual([
      "/approvals?service=fbs&show=usage",
      "/approvals?service=fbs&show=usage&result=short",
      "/approvals?service=fbs&show=usage&result=over",
      "/approvals?service=fbs",
      "/approvals?service=fbs&view=todo",
      "/approvals?service=fbs&view=review",
    ]);
    expect(opens(show([]))).toHaveLength(6);
  });

  it("VISIT-31 D-157 with nothing left to submit or review, Used and Approved open the finished logs", () => {
    const even = line("1", "consultant", { authorized: 10, scheduled: 10, completed: 10, used: 10, approved: 10 });
    expect(text(show([even]))).toContain("Approved 10 all of them");
    expect(opens(show([even])).slice(4)).toEqual(["/approvals", "/approvals?view=approved"]);
    // The hours are someone else's to submit, so this list has none of them.
    expect(opens(show([ana], "", { submit: null, review: null })).slice(4)).toEqual(["/approvals", "/approvals?view=approved"]);
  });

  it("VISIT-31 gives days their own line, and an empty month its zeros", () => {
    const day = line("4", "consultant", { authorized: 6, scheduled: 4 }, { service: { name: "S", code: "2", unit: "day", kind: "fbs" } });
    expect(text(show([ana, day]))).toContain("Days: 4 scheduled of 6 authorized, 2 short");
    expect(text(show([day]))).toContain("Days scheduled 4 of 6 authorized");
    expect(text(show([]))).toContain("Hours scheduled 0 none authorized");
  });

  it("VISIT-31 says a past month's missing hours are not done, and names the month beside every month's logs", () => {
    expect(text(show([ana], "month=2026-11", undefined, "2026-11"))).toContain("14 not done");
    expect(text(show([ana], "month=all"))).toContain("Dec 2026");
  });
});

describe("PLAT-12 the rows of the Usage view", () => {
  it("PLAT-12 each row has the individual's avatar, as the logs do", () => {
    const app: UsageApp = { path: "/approvals", params: new URLSearchParams(), navigate: () => {}, turn: () => {}, link: "a", words: usageWords("en"), listWords: listPageWords("en").list, f: fieldFormat("en") };
    const html = renderToStaticMarkup(<UsageList usage={{ month: "2026-12", today: "2026-12-23", rows: [ana, ben] }} app={app} links={{ open: (id) => `/${id}`, name: (c) => c.firstName, avatar: (name) => <i data-avatar={name} />, uci: false }} />);
    expect([...html.matchAll(/data-avatar="([^"]+)"/g)].map((m) => m[1])).toEqual(["First1", "First2"]);
  });
});
