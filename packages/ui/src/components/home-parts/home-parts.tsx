import type { ComponentType, ReactNode } from "react";
import { Badge, Card, Heading, List, ListRow, Skeleton, StatDesc, StatTitle, StatValue } from "@wizeworks/silicaui-react";
import type { HomeWords } from "@tendline/i18n";

/** The app's link (next/link in a Next app), so this package needs no router. */
type LinkLike = ComponentType<{ href: string; className?: string; children: ReactNode }>;

/** How many rows a panel shows before "See all N", and how many jobs To do shows. */
export const PANEL_ROWS = 3;
export const TODO_ROWS = 5;

/** A row's words: what in bold, the line under it muted. Long words end in "…" and never push the right side away. */
export function RowText({ title, line }: { title: ReactNode; line?: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="truncate font-semibold">{title}</span>
      {line && <span className="truncate text-sm text-secondary">{line}</span>}
    </span>
  );
}

const FOOT_LINK = "link link-hover inline-flex min-h-11 items-center gap-1 text-sm font-semibold sm:min-h-0";

/** "See all N" at the bottom right of a card. `more`: a second way in (the late ones, a related list), at the left. */
function Footer({ all, more, link: Link }: { all?: { href: string; label: string } | null | undefined; more?: ReactNode; link: LinkLike }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-1 border-t border-base-200 px-5 py-2.5">
      {more && <span className="me-auto flex flex-wrap items-center gap-x-5 gap-y-1">{more}</span>}
      {all && (
        <Link href={all.href} className={FOOT_LINK}>
          {all.label}
        </Link>
      )}
    </div>
  );
}

/** A footer link beside "See all N" (HomePanel's `more`), the same size. */
export function PanelLink({ href, children, className = "", link: Link }: { href: string; children: ReactNode; className?: string; link: LinkLike }) {
  return (
    <Link href={href} className={`${FOOT_LINK} ${className}`}>
      {children}
    </Link>
  );
}

/**
 * D-132 (home page standard): one panel of a home. Its icon and title, a count
 * badge when it helps, the rows (PANEL_ROWS at most: the page cuts them), and
 * "See all N" at the bottom right. Rows are `HomeRow`s inside `HomeRows`.
 */
export function HomePanel({
  title,
  icon,
  count,
  all,
  more,
  id,
  link,
  children,
}: {
  title: string;
  icon?: ReactNode;
  count?: number;
  all?: { href: string; label: string } | null;
  /** Links at the left of the footer, beside "See all N" (`PanelLink`). */
  more?: ReactNode;
  /** An anchor, so a To do line on the same page can open the panel. */
  id?: string;
  link: LinkLike;
  children: ReactNode;
}) {
  return (
    <Card id={id} className={`overflow-hidden ${id ? "scroll-mt-6" : ""}`}>
      <section aria-label={title} className="flex h-full flex-col">
        <div className="flex items-center gap-2.5 px-5 pt-3.5 pb-2.5">
          {icon && <span className="flex shrink-0 text-primary [&>svg]:size-[18px]" aria-hidden>{icon}</span>}
          <Heading level={2} size={6} className="min-w-0 flex-1">{title}</Heading>
          {count != null && count > 0 && <Badge variant="soft" color="primary" size="sm">{count}</Badge>}
        </div>
        <div className="flex-1">{children}</div>
        {(all || more) && <Footer all={all} more={more} link={link} />}
      </section>
    </Card>
  );
}

/** The rows of a panel: a line between each, none above the first. */
export function HomeRows({ children }: { children: ReactNode }) {
  return <List className="rounded-none border-t border-base-200 [&>li+li]:border-t [&>li+li]:border-base-200">{children}</List>;
}

/**
 * One row that opens its record (D-64): the whole row is the link. `lead` is a time, an icon or a photo; `end` a badge
 * or a short fact; `below` one bar or key number under the words (layout.md, line 3); `action` the row's one step,
 * on top of the row's link, at the end of the row and under the words, the full width, on a phone. A row with nothing
 * to open (no `href`) is plain and does not light.
 */
export function HomeRow({
  href,
  title,
  line,
  lead,
  end,
  below,
  action,
  link: Link,
}: {
  href?: string | null;
  title: ReactNode;
  line?: ReactNode;
  lead?: ReactNode;
  end?: ReactNode;
  below?: ReactNode;
  action?: ReactNode;
  link: LinkLike;
}) {
  return (
    <ListRow className={`relative flex-col items-stretch gap-1.5 px-5 py-2.5 ${href ? "row-link-host hover:bg-base-200/50" : ""}`}>
      <span className={`flex min-w-0 items-center gap-x-3 ${action ? "flex-wrap gap-y-2 sm:flex-nowrap" : "flex-nowrap"}`}>
        {lead}
        <span className="flex min-w-0 flex-1 basis-0 flex-col gap-0.5">
          {href ? (
            <Link href={href} className="row-link truncate font-semibold text-base-content no-underline">{title}</Link>
          ) : (
            <span className="truncate font-semibold">{title}</span>
          )}
          {line && <span className="truncate text-sm text-secondary">{line}</span>}
        </span>
        {end && <span className="flex shrink-0 items-center gap-3">{end}</span>}
        {action && <span className="row-link-over flex shrink-0 max-sm:w-full max-sm:*:w-full">{action}</span>}
      </span>
      {below}
    </ListRow>
  );
}

/** One job in To do: what, why in one line, and the one control that does it. */
export interface TodoItem {
  id: string;
  what: string;
  why?: string;
  tone: "waiting" | "warning" | "error";
  icon: ReactNode;
  action: ReactNode;
}

const TONE = { waiting: "bg-primary/10 text-primary", warning: "bg-warning/15 text-warning-content", error: "bg-error/15 text-error" } as const;

/**
 * D-132: To do, first on every home. TODO_ROWS jobs at most, then "See all N".
 * With nothing to do it stays as one line, so the reader knows it looked.
 * On a phone each job's button goes under its words, the full width.
 */
export function HomeTodo({
  items,
  total,
  allHref,
  expanded = false,
  words,
  link,
}: {
  items: TodoItem[];
  total: number;
  allHref?: string;
  /** The reader opened "See all N": every job shows. */
  expanded?: boolean;
  words: HomeWords;
  link: LinkLike;
}) {
  const shown = expanded ? items : items.slice(0, TODO_ROWS);
  return (
    <HomePanel title={words.todo} count={total} link={link} all={allHref && total > shown.length ? { href: allHref, label: words.seeAll(total) } : null}>
      {shown.length === 0 ? (
        <p role="status" className="border-t border-base-200 px-5 py-3 text-secondary">{words.nothing}</p>
      ) : (
        <HomeRows>
          {shown.map((x) => (
            <ListRow key={x.id} className="flex-col items-stretch gap-2.5 px-5 py-3 sm:flex-row sm:items-center sm:gap-3.5">
              <span className="flex min-w-0 flex-1 items-start gap-3">
                <span aria-hidden className={`flex size-8 shrink-0 items-center justify-center rounded-field [&>svg]:size-4 ${TONE[x.tone]}`}>{x.icon}</span>
                <RowText title={x.what} line={x.why} />
              </span>
              <span className="flex shrink-0 max-sm:*:w-full">{x.action}</span>
            </ListRow>
          ))}
        </HomeRows>
      )}
    </HomePanel>
  );
}

/** The panels of a home: two columns from 64rem of page width, one below it. Each panel keeps its own height. */
export function HomePanels({ children }: { children: ReactNode }) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-4 @5xl:grid-cols-2 @5xl:gap-page">{children}</div>
    </div>
  );
}

/** An empty panel: what will show here, and when. */
export function PanelEmpty({ children }: { children: ReactNode }) {
  return <div className="flex flex-col items-start gap-2.5 border-t border-base-200 px-5 py-3 text-secondary">{children}</div>;
}

/**
 * D-132: one number of a home's strip (inside `StatStrip`). It is a link to its list with the filters already set.
 * `wrap`: a value that is words (a name), held to two lines instead of cut.
 */
export function HomeNumber({ href, title, value, desc, wrap = false, link: Link }: { href: string; title: string; value: ReactNode; desc?: ReactNode; wrap?: boolean; link: LinkLike }) {
  return (
    <Link href={href} className="stat relative no-underline hover:bg-base-200">
      <StatTitle>{title}</StatTitle>
      <StatValue className={wrap ? "line-clamp-2 text-xl leading-tight break-words" : "tabular-nums"}>{value}</StatValue>
      {desc && <StatDesc>{desc}</StatDesc>}
    </Link>
  );
}

/** A panel while it loads (its own `Suspense`): grey bars the size of its title and rows. */
export function HomePanelLoading({ rows = PANEL_ROWS, label }: { rows?: number; label: string }) {
  return (
    <Card className="overflow-hidden" role="status" aria-busy="true" aria-label={label}>
      <div className="flex items-center gap-2.5 px-5 pt-3.5 pb-2.5">
        <Skeleton className="size-5 rounded-field" />
        <Skeleton className="h-5 w-40" />
      </div>
      <div className="flex flex-col border-t border-base-200">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className={`flex flex-col gap-1.5 px-5 py-2.5 ${i ? "border-t border-base-200" : ""}`}>
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3.5 w-3/4" />
          </div>
        ))}
      </div>
    </Card>
  );
}
