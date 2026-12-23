import { getSwitchedOn } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { youPagesFor } from "@/lib/settings-nav";
import { YouNav } from "./you-nav";

/**
 * D-104: every page about the person (profile, language, sidebar, calendar),
 * opened from the menu on their name in the sidebar. The title row, then tabs
 * between those pages, then the page. The agency's settings are not here.
 */
export async function YouPage({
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
  const [{ t }, switchedOn] = await Promise.all([getWords(), getSwitchedOn()]);
  const w = t.shared.settingsNav;
  const pages = youPagesFor(switchedOn).map((e) => ({ href: `/settings/${e.slug}`, label: w.pages[e.slug].label }));
  return (
    <div className="flex flex-col gap-page">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 max-w-3xl flex-1 flex-col gap-1.5">
          <h1>{title}</h1>
          {description && <p className="text-secondary">{description}</p>}
        </div>
        {actions && <div className="flex max-w-full shrink-0 flex-wrap gap-2 max-sm:w-full max-sm:*:min-h-11 max-sm:*:flex-1 sm:ms-auto">{actions}</div>}
      </header>
      <YouNav label={t.shared.you.nav} pages={pages} />
      <div className="flex min-w-0 max-w-4xl flex-col gap-7">{children}</div>
    </div>
  );
}
