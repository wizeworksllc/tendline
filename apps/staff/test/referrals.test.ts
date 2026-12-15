import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { staffWords, terms } from "@tendline/i18n";

const read = (path: string) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

describe("referrals page", () => {
  it("REF-04 puts the counts on one short line, as on Approvals", () => {
    const en = staffWords("en").clients.referrals;
    const es = staffWords("es").clients.referrals;
    expect(en.summary(6, 4, "2 h 35 min")).toBe("6 open · 4 late · average answer 2 h 35 min this month.");
    expect(en.summary(6, 0, null)).toBe("6 open · none answered yet this month.");
    expect(en.summary(0, 0, "1 h")).toBe("None open · average answer 1 h this month.");
    expect(es.summary(1, 1, "2 h")).toBe("1 abierto · 1 vencido · respuesta promedio de 2 h este mes.");
  });

  it("REF-05 D-62 shows every status as the same short badge", () => {
    const table = read("app/referrals/referrals-table.tsx");
    const colors = table.slice(table.indexOf("const STATUS_COLOR"), table.indexOf("export function ReferralStatusBadge"));
    const badge = table.slice(table.indexOf("export function ReferralStatusBadge"), table.indexOf("/**", table.indexOf("export function ReferralStatusBadge")));
    // One color per status, and one Badge for all of them: no status reads as plain text.
    for (const status of ["new", "contacted", "accepted", "declined", "waitlisted"]) expect(colors).toContain(`  ${status}: `);
    expect(badge).toContain("return <Badge color={STATUS_COLOR[status]}");
    expect(badge).not.toContain("StateLabel");
    // D-62: each status is one or two words.
    for (const lang of ["en", "es"] as const) {
      for (const word of Object.values(terms(lang).referralStatus)) expect(word.split(" ").length).toBeLessThanOrEqual(2);
    }
  });

  it("REF-04 CLIENT-01 names the person in full in the list, as in the panel", () => {
    const table = read("app/referrals/referrals-table.tsx");
    expect(table).toContain("{listName(r)}");
    expect(table).not.toContain("shortName(r)");
    expect(read("app/referrals/referral-panel.tsx")).toContain("title={listName(r)}");
  });

  it("REF-04 PLAT-08 wraps the clock words instead of cutting them", () => {
    const table = read("app/referrals/referrals-table.tsx");
    const clock = table.slice(table.indexOf("export function ReferralClock"), table.indexOf("const STATUS_COLOR"));
    expect(clock).not.toContain("truncate");
    expect(clock).toContain("items-start");
  });

  it("REF-05 PLAT-08 uses the same compact table and list-and-panel layout as Approvals", () => {
    const table = read("app/referrals/referrals-table.tsx");
    expect(table).toContain('<Table size="sm" stack="xl">');
    expect(read("app/approvals/approvals-table.tsx")).toContain('<Table size="sm" stack="xl">');
    for (const page of ["app/referrals/page.tsx", "app/approvals/page.tsx"]) expect(read(page)).toContain("<ListAndPanel");
    for (const panel of ["app/referrals/referral-panel.tsx", "app/approvals/review-panel.tsx"]) {
      const src = read(panel);
      expect(src).toContain("<SidePanel");
      expect(src).toContain("<SidePanelHeader");
    }
  });

  it("REF-05 puts the decisions in the panel's pinned row, on one row", () => {
    const panel = read("app/referrals/referral-panel.tsx");
    const footer = panel.slice(panel.indexOf("footer={"), panel.indexOf("<SidePanelHeader"));
    expect(footer).toContain("<ReferralDecisions");
    const dialogs = read("app/referrals/dialogs.tsx");
    const row = dialogs.slice(dialogs.indexOf("export function ReferralDecisions"));
    for (const control of ["<AcceptDialog", 'status="contacted"', '"waitlisted"', '"declined"']) expect(row).toContain(control);
    // Waitlist and Decline are buttons only where all four fit; otherwise they sit under More.
    expect(row).toContain('className="hidden @2xl:contents"');
    expect(row).toContain('className="contents @2xl:hidden"');
    // "Accept" until the row has room for the whole label.
    expect(dialogs).toMatch(/@lg:hidden">\{w\.acceptShort\}/);
    for (const lang of ["en", "es"] as const) expect(staffWords(lang).clients.referrals.acceptShort.split(" ")).toHaveLength(1);
  });

  it("REF-05 PLAT-08 lets the panel reach the bottom of the window, however short the list", () => {
    const layout = read("components/list-and-panel.tsx");
    expect(layout).toContain("<FitPanel");
    expect(layout).toContain("xl:h-[var(--panel-h,");
    expect(layout).not.toContain("xl:max-h-");
    expect(read("components/fit-panel.tsx")).toContain('setProperty("--panel-h"');
  });

  it("REF-04 makes the coordinator and guardian phones real links, and cuts a long email at its end", () => {
    const panel = read("app/referrals/referral-panel.tsx");
    expect(panel).not.toContain("[^d+]");
    expect(panel.match(/replace\(\/\[\^\\d\+\]\/g, ""\)/g)?.length).toBe(2);
    expect(panel).toMatch(/mailto:[^\n]*title=\{r\.coordinator\.email\}[^\n]*truncate/);
    expect(panel).not.toContain("break-all");
  });

  it("REF-05 turns four tabs into one select on a phone", () => {
    expect(read("app/referrals/page.tsx")).toContain('phone="select"');
    expect(read("components/status-tabs.tsx")).toContain('className="w-full sm:hidden"');
  });
});
