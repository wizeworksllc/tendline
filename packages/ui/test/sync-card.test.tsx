// VISIT-11 PLAT-08 (D-66): the consultant app's sync card on a computer, in
// the collapsed rail and on a phone. Counts and times only.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AppSidebar, type SidebarProps } from "../src/components/app-sidebar/app-sidebar";
import { SyncButton, SyncCard, SyncNotice, type SyncStatus } from "../src/components/sync-card/sync-card";
import { CalendarDays } from "../src/icons";

const sent: SyncStatus = { state: "sent", title: "All sent", line: "Last sent 11:42 AM", label: "All sent, last sent 11:42 AM", count: 0, href: "/outbox" };
const waiting: SyncStatus = {
  state: "waiting",
  title: "2 waiting to send",
  line: "They send by themselves when you have signal.",
  label: "2 waiting to send, they send by themselves when you have signal.",
  count: 2,
  href: "/outbox",
};
const offline: SyncStatus = { state: "offline", title: "No signal", line: "Since 11:20 AM", label: "No signal, since 11:20 AM", count: 0, href: "/outbox" };
const refused: SyncStatus = { ...waiting, state: "refused", title: "1 not accepted", line: "Open to see why, then tell the office.", label: "1 not accepted, open to see why, then tell the office.", count: 1 };

const html = (el: React.ReactElement) => renderToStaticMarkup(el);

describe("sync card", () => {
  it("VISIT-11 the card shows the title and line as one link to the outbox, with a chevron only when something waits", () => {
    const out = html(<SyncCard status={sent} />);
    expect(out).toMatch(/<a href="\/outbox"[^>]*>.*All sent.*Last sent 11:42 AM.*<\/a>/);
    expect(out).toContain('data-sync-chip="sent"');
    expect(out).not.toContain("data-sync-chevron");
    expect(html(<SyncCard status={waiting} />)).toContain("data-sync-chevron");
    expect(html(<SyncCard status={refused} />)).toContain('data-sync-chip="refused"');
  });

  it("VISIT-11 the phone icon is named by the title and line, with a dot only when something waits", () => {
    const alone = html(<SyncButton status={sent} />);
    expect(alone).toContain('aria-label="All sent, last sent 11:42 AM"');
    expect(alone).toContain('href="/outbox"');
    expect(alone).not.toContain("data-sync-dot");
    expect(html(<SyncButton status={waiting} />)).toContain("data-sync-dot");
  });

  it("VISIT-11 the card under the phone's top bar shows only while something waits or was refused", () => {
    expect(html(<SyncNotice status={null} />)).toBe("");
    expect(html(<SyncNotice status={sent} />)).toBe("");
    expect(html(<SyncNotice status={offline} />)).toBe("");
    expect(html(<SyncNotice status={waiting} />)).toContain("2 waiting to send");
    expect(html(<SyncNotice status={{ ...offline, count: 2, line: "Since 11:20 AM · 2 saved on this device" }} />)).toContain("2 saved on this device");
    expect(html(<SyncNotice status={refused} />)).toContain("1 not accepted");
  });
});

const base: SidebarProps = {
  tenant: { name: "Harbor Behavioral (Demo)", initials: "HB", switchable: false, href: "/" },
  sections: [{ id: "places", items: [{ id: "today", label: "Today", href: "/", icon: CalendarDays, current: true }] }],
  user: { name: "Dev user", role: "Consultant", initials: "DU" },
  collapsed: false,
  onCollapsedChange: () => {},
  poweredBy: false,
  phoneNav: false,
  labels: { nav: "Main", collapse: "Collapse", expand: "Expand", search: "Search…", switchAgency: "Switch agency", settings: "Settings", poweredBy: "Powered by", close: "Close", more: "More" },
};

describe("sync card in the sidebar footer", () => {
  it("NAV-01 VISIT-11 shows the card above the person when expanded", () => {
    const out = html(<AppSidebar {...base} status={sent} />);
    expect(out).toContain('data-sync-card="sent"');
    expect(out.indexOf("data-sync-card")).toBeLessThan(out.indexOf("Dev user"));
  });

  it("NAV-03 VISIT-11 shows only the named icon in the collapsed rail", () => {
    const out = html(<AppSidebar {...base} collapsed status={waiting} />);
    expect(out).not.toContain("data-sync-card");
    expect(out).toContain('aria-label="2 waiting to send, they send by themselves when you have signal."');
  });

  it("NAV-01 an app with no status shows no sync card", () => {
    const out = html(<AppSidebar {...base} />);
    expect(out).not.toContain("data-sync");
  });
});
