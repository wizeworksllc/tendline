import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AppSidebar, type SidebarProps } from "../src/components/app-sidebar/app-sidebar";
import { SheetBody } from "../src/components/app-sidebar/phone-nav";
import { CalendarDays, ClipboardCheck, IdCard, Languages, PhoneCall, Users } from "../src/icons";

const base: SidebarProps = {
  tenant: { name: "Harbor Behavioral (Demo)", initials: "HB", switchable: false, href: "/today" },
  sections: [
    {
      id: "primary",
      items: [
        { id: "today", label: "Today", href: "/today", icon: CalendarDays, current: true },
        { id: "approvals", label: "Approvals", href: "/approvals", icon: ClipboardCheck, current: false, count: 4, countLabel: "need review" },
      ],
    },
    { id: "caseload", label: "Caseload", items: [{ id: "clients", label: "Individuals", href: "/individuals", icon: Users, current: false }] },
    { id: "operations", label: "Operations", items: [] },
  ],
  user: { name: "Dev user", role: "Owner", initials: "DU", settingsHref: "/settings" },
  collapsed: false,
  onCollapsedChange: () => {},
  poweredBy: true,
  labels: {
    nav: "Main",
    collapse: "Collapse sidebar",
    expand: "Expand sidebar",
    search: "Search…",
    switchAgency: "Switch agency",
    settings: "Settings",
    poweredBy: "Powered by",
    close: "Close",
    more: "More",
  },
};

const html = (over: Partial<SidebarProps> = {}) => renderToStaticMarkup(<AppSidebar {...base} {...over} />);

describe("REL-18 What's new in the menu on the person's name", () => {
  const menu = [
    { id: "profile", label: "Profile", href: "/settings/profile", icon: IdCard },
    { id: "whatsNew", label: "What’s new", href: "/whats-new", icon: Languages, divided: true, count: 4, countLabel: "not read" },
  ];

  it("REL-18 says there is something new on the person's button, and nothing once it is read", () => {
    expect(html({ user: { ...base.user, menu } })).toContain("What’s new 4 not read");
    expect(html({ user: { ...base.user, menu: [menu[0]!, { ...menu[1]!, count: 0 }] } })).not.toContain("not read");
  });

  it("REL-18 the phone's More has the item with its count", () => {
    const out = renderToStaticMarkup(<SheetBody {...base} user={{ ...base.user, menu }} rest={[]} close={() => {}} />);
    expect(out).toMatch(/href="\/whats-new"[^]*What’s new<span class="sr-only">, 4 not read<\/span>/);
  });
});

describe("AppSidebar", () => {
  it("NAV-01 renders sections in order and hides an empty one", () => {
    const out = html();
    expect(out.indexOf("Today")).toBeLessThan(out.indexOf("Caseload"));
    expect(out).toContain("Caseload");
    expect(out).not.toContain("Operations");
    expect(out).not.toContain("Search…"); // no onSearch: hidden until the palette exists
  });

  it("NAV-06 shows a count with its words for screen readers, and none for 0", () => {
    expect(html()).toContain(", 4 need review");
    const zero = html({
      sections: [{ id: "p", items: [{ id: "a", label: "Approvals", href: "/a", icon: ClipboardCheck, current: false, count: 0 }] }],
    });
    expect(zero).not.toMatch(/>0</);
    const many = html({
      sections: [{ id: "p", items: [{ id: "a", label: "Approvals", href: "/a", icon: ClipboardCheck, current: false, count: 140 }] }],
    });
    expect(many).toContain("99+");
  });

  it("NAV-01 PLAT-08 a link in the icon rail still says its name", () => {
    const rail = html({ collapsed: true });
    expect(rail).toContain('aria-label="Today"');
    expect(rail).toContain('aria-label="Approvals, 4 need review"');
    expect(html()).not.toContain('aria-label="Today"');
  });

  it("NAV-07 adds on-call status to the item's name", () => {
    const out = html({
      sections: [
        {
          id: "o",
          items: [{ id: "crisis", label: "Crisis line", href: "/crisis", icon: PhoneCall, current: false, status: { text: "On call until 8 PM", tone: "success" } }],
        },
      ],
    });
    expect(out).toContain(", On call until 8 PM");
  });

  it("NAV-10 uses an aside with one labelled nav, labelled lists and aria-current", () => {
    const out = html();
    expect(out).toMatch(/<aside[^>]*data-sidebar="expanded"/);
    // The sidebar's nav, and the phone dock's; only one shows at a time.
    expect(out.match(/<nav [^>]*aria-label="Main"/g)).toHaveLength(2);
    expect(out).toMatch(/<ul aria-labelledby="[^"]+-caseload"/);
    expect(out).toMatch(/aria-current="page"[^>]*>|href="\/today"[^>]*aria-current="page"/);
    expect(out).toMatch(/aria-label="Collapse sidebar"[^>]*aria-expanded="true"|aria-expanded="true"[^>]*aria-label="Collapse sidebar"/);
  });

  it("NAV-11 marks the viewport default when the user has not chosen", () => {
    expect(html({ collapsed: null })).toMatch(/<aside[^>]*data-sidebar="auto"/);
    expect(html({ collapsed: true })).toMatch(/<aside[^>]*data-sidebar="collapsed"/);
  });

  it("NAV-11 docks the first four places on a phone, then More", () => {
    const items = ["today", "approvals", "clients", "visits", "plans"].map((id) => ({
      id,
      label: id,
      href: `/${id}`,
      icon: Users,
      current: id === "plans",
    }));
    const out = html({ sections: [{ id: "p", items }] });
    const from = out.indexOf("data-app-dock");
    const dock = out.slice(from, out.indexOf("</nav>", from));
    expect(dock).toContain('href="/visits"');
    expect(dock).not.toContain('href="/plans"');
    expect(dock).toMatch(/dock-item-active[^>]*>.*More/);
  });

  it("NAV-11 NAV-15 an app chooses its own dock, and a task screen trades the dock for its footer", () => {
    const items = ["today", "schedule", "clients", "crisis"].map((id) => ({ id, label: id, href: `/${id}`, icon: Users, current: false }));
    const out = html({ sections: [{ id: "p", items }], dock: ["today", "crisis"] });
    const from = out.indexOf("data-app-dock");
    const dock = out.slice(from, out.indexOf("</nav>", from));
    expect(dock).toContain('href="/crisis"');
    expect(dock).not.toContain('href="/schedule"');
    expect(html({ phoneDock: false })).not.toContain("data-app-dock");
    expect(html({ phoneBar: false })).not.toContain("data-app-bar");
    expect(html()).toContain("data-app-bar");
  });

  it("NAV-11 the More sheet lists only what the dock has no room for, then pinned clients and Settings", () => {
    const items = ["today", "approvals", "clients", "visits", "plans"].map((id) => ({
      id,
      label: id,
      href: `/${id}`,
      icon: Users,
      current: id === "plans",
    }));
    const props: SidebarProps = {
      ...base,
      sections: [{ id: "p", items: items.slice(0, 4) }, { id: "c", label: "Care", items: items.slice(4) }],
      pinned: { label: "Pinned", items: [{ id: "c1", initials: "AB", detail: "Next visit Thu", href: "/clients/c1" }] },
    };
    const out = renderToStaticMarkup(<SheetBody {...props} rest={items.slice(4)} close={() => {}} />);
    expect(out).toContain('href="/plans"');
    expect(out).not.toContain('href="/today"');
    expect(out).toContain(">Care<");
    expect(out).toMatch(/href="\/plans"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/plans"/);
    expect(out).toContain('href="/clients/c1"');
    expect(out).toContain('href="/settings"');
  });

  it("PLAT-08 names the agency link by its name in text, the initials hidden, so the name matches what shows", () => {
    for (const out of [html({ collapsed: false }), html({ collapsed: true })]) {
      const link = out.match(/<a [^>]*href="\/today"[^>]*>.*?<\/a>/)?.[0] ?? "";
      expect(link).not.toContain("aria-label");
      expect(link).toContain("Harbor Behavioral (Demo)");
      expect(link).toMatch(/aria-hidden="true"[^>]*>HB</);
    }
  });

  it("NAV-13 D-104 opens a menu of the person's own pages from their name, named by the name it shows", () => {
    const menu = [
      { id: "profile", label: "Profile", href: "/settings/profile", icon: IdCard },
      { id: "language", label: "Language", href: "/settings/language", icon: Languages },
    ];
    for (const collapsed of [false, true]) {
      const out = html({ collapsed, user: { ...base.user, menu }, labels: { ...base.labels, you: "Your settings" } });
      const trigger = out.match(/<button[^>]*data-you-menu[^>]*>.*?<\/button>/)?.[0] ?? "";
      expect(trigger).toContain('aria-haspopup="menu"');
      expect(trigger).not.toContain("aria-label");
      expect(trigger).toContain("Dev user");
    }
    // Without pages about the person, the name is text, not a button.
    expect(html()).not.toContain("data-you-menu");
  });

  it("NAV-11 D-104 lists the person's own pages in the phone More sheet, before Settings", () => {
    const menu = [{ id: "profile", label: "Profile", href: "/settings/profile", icon: IdCard, current: true }];
    const out = renderToStaticMarkup(<SheetBody {...base} user={{ ...base.user, menu }} rest={[]} close={() => {}} />);
    expect(out).toContain('href="/settings/profile"');
    expect(out.indexOf("/settings/profile")).toBeLessThan(out.indexOf('href="/settings"'));
    expect(out).toMatch(/href="\/settings\/profile"[^>]*aria-current="page"/);
  });

  it("NAV-13 shows the tenant's initials and the Tendline credit", () => {
    const out = html();
    expect(out).toContain(">HB<");
    expect(out).toContain('src="/brand/tendline-horizontal.svg"');
    expect(html({ poweredBy: false })).not.toContain("tendline-horizontal");
  });

  it("PORTAL-01 puts the crisis line above the person: a card that calls, and its icon alone in the rail", () => {
    const crisis = { title: "Crisis line", number: "(559) 555-0100", note: "Any time, day or night", href: "tel:5595550100", label: "Crisis line (559) 555-0100, any time, day or night" };
    const open = html({ crisis });
    expect(open).toContain("data-crisis-card");
    expect(open).toContain('href="tel:5595550100"');
    expect(open).toContain("(559) 555-0100");
    expect(open).toContain("Any time, day or night");
    expect(open.indexOf("data-crisis-card")).toBeLessThan(open.indexOf("Dev user"));
    const rail = html({ crisis, collapsed: true });
    expect(rail).not.toContain("data-crisis-card");
    expect(rail).toContain("data-crisis-button");
    expect(rail).toContain('aria-label="Crisis line (559) 555-0100, any time, day or night"');
    expect(html()).not.toContain("data-crisis");
  });
});
