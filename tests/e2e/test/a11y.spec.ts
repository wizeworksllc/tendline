// PLAT-08, WEB-05: every main screen passes axe's WCAG 2.1 AA rules, on a
// desktop and on a phone. A screen with a list also opens its first row.
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible } from "../src/axe.ts";
import { ORIGINS, stateFile, type LoginName } from "../src/places.ts";
import { keepUnlocked } from "../src/lock.ts";

interface Screen {
  path: string;
  /** A link on the page to open next, such as the first client. A list is opened one after the other. */
  open?: string | string[];
  /** After `open`, check every tab of that page too. Each tab is a link. */
  tabs?: boolean;
}

interface Group {
  app: keyof typeof ORIGINS;
  login: LoginName | null;
  screens: Screen[];
}

const GROUPS: Group[] = [
  {
    app: "staff",
    login: null,
    screens: [{ path: "/sign-in" }, { path: "/forgot-password" }],
  },
  {
    app: "staff",
    login: "owner",
    screens: [
      { path: "/today" },
      { path: "/visits/list", open: 'main tbody a[href^="/visits/"]' },
      { path: "/visits/week" },
      { path: "/visits/list?show=usage", open: 'main a[href^="/visits/usage/"]' },
      { path: "/notes", open: 'main tbody a[href^="/notes/"]' },
      { path: "/notes/new" },
      { path: "/settings/service-log-templates" },
      { path: "/settings/service-log-templates/fbs/edit" },
      { path: "/individuals", open: 'main a[href^="/individuals/"]:not([href^="/individuals/export"]):not([href="/individuals/new"])' },
      // D-131: the long forms that were dialogs are pages.
      { path: "/individuals/new" },
      { path: "/incidents/new" },
      { path: "/tasks/new" },
      { path: "/staff/new" },
      { path: "/calendar/new" },
      { path: "/settings/website/footer" },
      { path: "/billing/private-pay/customers/new" },
      { path: "/community-partners/new" },
      { path: "/referrals/new" },
      { path: "/regional-centers/new" },
      { path: "/authorizations", open: 'main tbody a[href^="/authorizations/"]' },
      { path: "/authorizations/new" },
      { path: "/visits/new" },
      { path: "/settings/branding/words" },
      { path: "/settings/website/sections/hero" },
      { path: "/settings/website/services/consulting" },
      { path: "/settings/website/roles/new" },
      { path: "/settings/website/testimonials/new" },
      { path: "/regional-centers", open: 'main a[href^="/regional-centers/"]:not([href="/regional-centers/new"])', tabs: true },
      { path: "/community-partners", open: 'main a[href^="/community-partners/"]:not([href="/community-partners/new"])', tabs: true },
      { path: "/messages", open: 'main a[href^="/messages/"]' },
      { path: "/referrals", open: 'main a[href^="/referrals/"]:not([href="/referrals/new"])' },
      { path: "/visits" },
      { path: "/visits/map" },
      { path: "/plans", open: 'main a[href^="/plans/"]' },
      { path: "/crisis" },
      { path: "/crisis/calls" },
      { path: "/staff", open: 'main a[href^="/staff/"]:not([href^="/staff/export"]):not([href="/staff/new"])', tabs: true },
      // D-103: Time and mileage, each tab, with an entry and a person open.
      { path: "/time?tab=approve", open: 'main a[href^="/time?tab=approve&"]' },
      { path: "/time", open: 'main a[href*="person="]' },
      { path: "/time?tab=miles", open: 'main a[href*="person="]' },
      { path: "/time?tab=mine" },
      { path: "/training", open: 'main table a[href^="/training/"]' },
      // LMS-05, LMS-08: the course builder: a draft, one of its lessons, and the preview.
      { path: "/training?view=drafts", open: ['main table a[href$="/edit"]', 'main a[href*="/edit/lessons/"]'] },
      { path: "/training?view=drafts", open: ['main table a[href$="/edit"]', 'main a[href*="/preview"]'] },
      { path: "/my-training" },
      { path: "/library", open: 'main table a[href^="/library/"]' },
      { path: "/library/new" },
      { path: "/billing" },
      { path: "/billing/payroll", open: 'main a[href^="/billing/payroll/"]:not([href$="/file"])' },
      { path: "/billing/private-pay", open: 'main table a.row-link[href^="/billing/private-pay/"]' },
      // D-110: Customers, one customer, and the import the list links to.
      { path: "/billing/private-pay/customers", open: 'main table a.row-link[href^="/billing/private-pay/customers/"]', tabs: true },
      { path: "/settings/import?kind=customers" },
      { path: "/reports" },
      { path: "/notifications" },
      { path: "/whats-new" },
      { path: "/whats-new?show=all" },
      { path: "/settings" },
      { path: "/settings/general" },
      { path: "/settings/users" },
      { path: "/settings/branding" },
      { path: "/settings/domains" },
      { path: "/settings/website" },
      { path: "/settings/audit-log" },
      { path: "/settings/record-retention" },
      { path: "/settings/payroll-file" },
      { path: "/settings/mileage" },
      { path: "/settings/consultant-app" },
      { path: "/settings/profile" },
    ],
  },
  {
    app: "field",
    login: null,
    screens: [{ path: "/sign-in" }],
  },
  {
    app: "field",
    login: "consultant",
    screens: [{ path: "/" }, { path: "/individuals", open: 'main a[href^="/individuals/"]', tabs: true }, { path: "/visits", open: 'main tbody a[href^="/visits/"]' }, { path: "/visits?show=usage", open: 'main a[href^="/visits/usage/"]' }, { path: "/visits/week" }, { path: "/visits/month" }, { path: "/visits/new" }, { path: "/tasks", open: 'main a[href^="/tasks/"]' }, { path: "/notifications?tab=all" }, { path: "/whats-new" }, { path: "/regional-centers", open: 'main a[href^="/regional-centers/"]', tabs: true }, { path: "/community-partners", open: 'main a[href^="/community-partners/"]', tabs: true }, { path: "/notes" }, { path: "/directory" }, { path: "/time" }, { path: "/time?log=new" }, { path: "/time/mileage" }, { path: "/time-off" }, { path: "/supervision" }, { path: "/settings" }, { path: "/settings/profile" }, { path: "/settings/language" }, { path: "/settings/security" }, { path: "/outbox" }, { path: "/training" }, { path: "/crisis", open: 'main a[href^="/crisis/new"]' }, { path: "/crisis/calls" }, { path: "/library", open: 'main a[href^="/library/"]' }],
  },
  {
    app: "portal",
    login: null,
    screens: [{ path: "/sign-in" }],
  },
  {
    app: "portal",
    login: "family",
    screens: [{ path: "/" }, { path: "/documents", open: 'main a[href^="/library/"]' }, { path: "/training" }, { path: "/help" }],
  },
  {
    app: "site",
    login: null,
    screens: [{ path: "/" }, { path: "/referral" }, { path: "/privacy" }, { path: "/terms" }, { path: "/nondiscrimination" }, { path: "/accessibility" }, { path: "/resources", open: 'main a[href^="/resources/"]' }],
  },
  {
    app: "console",
    login: null,
    screens: [{ path: "/sign-in" }],
  },
  {
    app: "console",
    login: "operator",
    screens: [{ path: "/" }, { path: "/tenants" }, { path: "/tenants/demo" }, { path: "/usage" }, { path: "/break-glass" }, { path: "/releases" }, { path: "/training", open: ['main table a[href^="/training/"]:not([href$="/edit"])'] }, { path: "/training", open: ['main a[href$="/edit"]', 'main a[href*="/edit/lessons/"]'] }],
  },
];

/** The page has its main content and no loading placeholder left. A page that sends the person on (My training with one course) has gone on. */
async function settled(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle");
  await page.locator("main").first().waitFor();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  // After a move inside the app the new title can land a moment after the page.
  await expect(page).toHaveTitle(/\S/);
}

for (const group of GROUPS) {
  test.describe(`${group.app}${group.login ? ` as ${group.login}` : ", signed out"}`, () => {
    if (group.login) test.use({ storageState: stateFile(group.login) });
    // PLAT-01: the consultant app opens unlocked, as on a phone in use.
    if (group.app === "field") test.beforeEach(({ context }) => keepUnlocked(context));
    for (const screen of group.screens) {
      const opened = [screen.open ?? []].flat();
      test(`PLAT-08 ${group.app} ${[screen.path, ...opened.slice(1)].join(" then ")} meets WCAG 2.1 AA`, async ({ page }) => {
        const res = await page.goto(ORIGINS[group.app] + screen.path);
        expect(res?.status(), "page loads").toBeLessThan(400);
        // A signed-in screen that bounced to sign-in is a broken test, not a pass.
        if (group.login) expect(new URL(page.url()).pathname).not.toMatch(/sign-in|two-step/);
        await settled(page);
        await expectAccessible(page);
        for (const link of opened) {
          const row = page.locator(link).first();
          // An empty list has nothing to open: say so in the report rather than fail.
          if ((await row.count()) === 0) {
            test.info().annotations.push({ type: "nothing to open", description: screen.path });
            return;
          }
          const before = page.url();
          await row.click();
          await page.waitForURL((u) => u.href !== before);
          await settled(page);
          await expectAccessible(page);
        }
        if (screen.tabs) {
          for (const href of await page.getByRole("tab").evaluateAll((tabs) => tabs.map((t) => t.getAttribute("href")!))) {
            await page.goto(ORIGINS[group.app] + href);
            await settled(page);
            await expectAccessible(page);
          }
        }
      });
    }
  });
}
