import Link from "next/link";
import { Breadcrumb } from "@wizeworks/silicaui-react";
import { getSwitchedOn } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { settingsFor } from "@/lib/settings-nav";
import { currentUser } from "@/lib/session";
import { SettingsNav } from "./settings-nav";

/**
 * Every settings page: the breadcrumb and title row across the top, then the
 * settings sub-menu beside the page's content. One frame for every settings page
 * (page review): the line under the title is one short line, so the menu and the
 * content start at the same height on each page, and the menu stays in view.
 */
export async function SettingsPage({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = await getWords();
  return (
    <div className="flex flex-col gap-page">
      <div className="flex flex-col gap-1.5">
        <Breadcrumb>
          <li><Link href="/settings">{t.shared.settingsNav.title}</Link></li>
          <li><span aria-current="page">{title}</span></li>
        </Breadcrumb>
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 max-w-3xl flex-1 flex-col gap-1.5">
            <h1>{title}</h1>
            {description && <p className="text-secondary">{description}</p>}
          </div>
          {/* On a phone the actions share the width, as in PageHeader. */}
          {actions && <div className="flex max-w-full shrink-0 flex-wrap gap-2 max-sm:w-full max-sm:*:min-h-11 max-sm:*:flex-1 sm:ms-auto">{actions}</div>}
        </header>
      </div>
      <div className="flex flex-col gap-page lg:flex-row lg:items-start lg:gap-8">
        <SettingsNav groups={settingsFor((await currentUser())?.roles ?? [], await getSwitchedOn())} />
        {/* A table header in settings keeps one line (page review); a narrow table stacks instead. */}
        <div className="flex min-w-0 flex-1 flex-col gap-7 [&_thead_th]:whitespace-nowrap">{children}</div>
      </div>
    </div>
  );
}
