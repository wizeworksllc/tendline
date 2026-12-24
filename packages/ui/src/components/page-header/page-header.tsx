import type { ReactNode } from "react";

/**
 * D-65: the title row every staff and console page starts with: what the page
 * is, a line under it, and the page's main actions on the right. One copy, so
 * both apps keep the same title size, line style and action slot.
 */
export function PageHeader({ title, badge, description, actions }: { title: string; /** The record's state, beside its name. */ badge?: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  // From 768 px the actions keep their spot at the top right and the description wraps beside them;
  // between 640 and 768 px they may take the next row, still on the right.
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 md:flex-nowrap">
      <div className="flex min-w-0 flex-col gap-1">
        {badge ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1>{title}</h1>
            {badge}
          </div>
        ) : (
          <h1>{title}</h1>
        )}
        {description && <p className="max-w-prose text-secondary">{description}</p>}
      </div>
      {/* On a phone the actions share the width, and each takes its own row when the words are too long to sit side by side (NAV-12: Spanish runs longer).
          Actions a reader may not use render nothing, and then the slot takes no room. */}
      {actions && <div className="flex empty:hidden max-w-full shrink-0 flex-wrap gap-2 max-sm:w-full max-sm:*:min-h-11 max-sm:*:flex-1 sm:ms-auto">{actions}</div>}
    </header>
  );
}
