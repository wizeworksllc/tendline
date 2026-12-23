import Link from "next/link";
import { Breadcrumb, Menu, MenuItem, MenuTitle } from "@wizeworks/silicaui-react";
import { LayoutGrid } from "@tendline/ui/icons";
import { getMyCalendar } from "@/app/settings/calendar/data";
import { getWords } from "@/lib/lang";
import { settingsPages, type SettingsGroupId, type SettingsPageId } from "@/lib/settings-pages";
import { AppBar, PAGE } from "./app-bar";
import { BackLink } from "./back-link";

/**
 * D-132 (the settings page standard): every page under the consultant's
 * Settings. Under 1024 px the bar's way back to Settings and the title; from
 * 1024 px the breadcrumb over the title, and the menu of the person's pages
 * at the left, 220 px wide, the open one marked. The line under the title,
 * then the page's sections, `gap-7` apart.
 */
export async function SettingsPage({ current, title, lede, children }: { current: SettingsPageId; title: string; lede?: React.ReactNode; children: React.ReactNode }) {
  const [{ lang, t }, calendar] = await Promise.all([
    getWords(),
    // slop-ok: the page still draws when the calendar cannot be read; My calendar is left out of the menu, as in the sidebar.
    getMyCalendar().catch(() => null),
  ]);
  const w = t.settings;
  const pages = settingsPages(lang, t, Boolean(calendar));
  const groups = [...new Set(pages.map((p) => p.group))] as SettingsGroupId[];
  return (
    <>
      <AppBar
        start={<BackLink href="/settings" label={w.back} className="lg:hidden" />}
        crumb={
          <Breadcrumb>
            <li><Link href="/settings">{w.title}</Link></li>
            <li><span aria-current="page">{title}</span></li>
          </Breadcrumb>
        }
        title={title}
      />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        {lede && <p className="max-w-prose text-sm text-secondary md:text-base">{lede}</p>}
        <div className="flex flex-col gap-page lg:flex-row lg:items-start lg:gap-8">
          <nav aria-label={w.pages} className="hidden flex-col gap-2 lg:sticky lg:top-6 lg:flex lg:w-[220px] lg:shrink-0">
            <Link href="/settings" className="link link-hover inline-flex min-h-9 items-center gap-2 px-3 text-sm font-semibold">
              <LayoutGrid aria-hidden className="size-4" />
              {w.all}
            </Link>
            <Menu className="w-full p-0">
              {groups.map((g) => (
                <MenuGroup key={g} label={w.groups[g]}>
                  {pages
                    .filter((p) => p.group === g)
                    .map((p) => (
                      <MenuItem key={p.id}>
                        <Link href={p.href} aria-current={p.id === current ? "page" : undefined}>{p.label}</Link>
                      </MenuItem>
                    ))}
                </MenuGroup>
              ))}
            </Menu>
          </nav>
          <div className="flex min-w-0 max-w-3xl flex-1 flex-col gap-7">{children}</div>
        </div>
      </main>
    </>
  );
}

function MenuGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      {/* A group label, as in the office's settings menu, with room above it so it starts its group. */}
      <MenuTitle className="mt-3 first:mt-0">{label}</MenuTitle>
      {children}
    </>
  );
}
