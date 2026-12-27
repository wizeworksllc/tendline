import type { ComponentType, ReactNode } from "react";
import { Breadcrumb, Card, Heading } from "@wizeworks/silicaui-react";

/** The app's link (next/link in a Next app), so this package needs no router. */
type LinkLike = ComponentType<{ href: string; className?: string; children: ReactNode }>;

/** One step of the breadcrumb: a link, or the page itself when it has no href. */
export interface Crumb {
  label: string;
  href?: string;
}

/**
 * D-131: the breadcrumb above a record or form page. The last step is the page and is not a link;
 * an earlier step with no href (a place that would open this same page) is plain text.
 */
export function PageCrumbs({ items, link: Link }: { items: Crumb[]; link: LinkLike }) {
  const last = items.length - 1;
  return (
    <Breadcrumb>
      {items.map((c, i) =>
        c.href && i < last ? (
          <li key={`${i}-${c.label}`}><Link href={c.href}>{c.label}</Link></li>
        ) : (
          <li key={`${i}-${c.label}`}><span aria-current={i === last ? "page" : undefined}>{c.label}</span></li>
        ),
      )}
    </Breadcrumb>
  );
}

/**
 * D-131 (record pages): who or what the record is. The photo or initials
 * (64 px; hidden on a phone), the name with its state badge, one line of facts,
 * and at most three buttons at the right: the main job primary, rare ones
 * behind More, last. They go under the name when the page is narrow, as beside an open
 * panel; on a phone they share the width there.
 */
export function RecordHeader({
  titleId,
  title,
  aside,
  photo,
  badge,
  facts,
  actions,
}: {
  /** The id the page's `<article aria-labelledby>` points at. */
  titleId: string;
  title: ReactNode;
  /** A short part after the name, such as a preferred name, in muted text. */
  aside?: ReactNode;
  photo?: ReactNode;
  badge?: ReactNode;
  facts?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="@container">
      <div className="flex flex-wrap items-start justify-between gap-4 @3xl:flex-nowrap">
        <div className="flex min-w-0 items-start gap-3.5">
          {photo && <span className="flex shrink-0 max-sm:hidden">{photo}</span>}
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 id={titleId}>
                {title}
                {aside && <span className="font-normal text-secondary"> {aside}</span>}
              </h1>
              {badge}
            </div>
            {facts && <p className="text-secondary">{facts}</p>}
          </div>
        </div>
        {actions && <div className="flex max-w-full shrink-0 flex-wrap gap-2 max-sm:w-full max-sm:*:min-h-11 max-sm:*:flex-1 sm:ms-auto">{actions}</div>}
      </div>
    </header>
  );
}

/**
 * D-131: a record's main column and side column. Two thirds and one third from
 * 64rem of page width, one column below it with the side column after the
 * main one. The side column holds the record's facts (Details, Team,
 * Authorization): each a card with its heading and one small button.
 * `sideFirst` puts the side column first in one column, for a side column a
 * phone needs before the main one (a crisis plan's calls).
 */
export function RecordColumns({ main, side, sideFirst = false }: { main: ReactNode; side?: ReactNode; sideFirst?: boolean }) {
  if (!side) return <div className="flex min-w-0 flex-col gap-page">{main}</div>;
  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-page @5xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className={`flex min-w-0 flex-col gap-page ${sideFirst ? "@max-5xl:order-2" : ""}`}>{main}</div>
        <div className="flex min-w-0 flex-col gap-page">{side}</div>
      </div>
    </div>
  );
}

/**
 * D-131: one section of a record. Its heading, at the right a link to all of
 * them ("All 21 visits"), one small button, or the link then the button, then its body: a card
 * holding three rows at most, or facts. `card={false}` for a body that is
 * already a card or a table in a card.
 */
export function RecordSection({
  id,
  title,
  all,
  action,
  card = true,
  link: Link,
  children,
}: {
  id: string;
  title: ReactNode;
  all?: { href: string; label: string } | null;
  action?: ReactNode;
  card?: boolean;
  link: LinkLike;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <Heading level={2} size={5} id={id}>{title}</Heading>
        {/* layout.md, Section headers: the button, then the way to the whole list at the row's end. */}
        {(all || action) && (
          <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
            {action}
            {all && <Link href={all.href} className="link link-hover inline-flex min-h-11 items-center text-sm font-semibold sm:min-h-0">{all.label}</Link>}
          </div>
        )}
      </div>
      {card ? <Card className="overflow-hidden">{children}</Card> : children}
    </section>
  );
}

/**
 * D-131 (form pages): a form of five fields or more on its own page. One
 * column, 680 px at most, its sections apart with a line between, and Cancel
 * then the main job at the bottom right (each half the width on a phone).
 * The page passes its own `<form>` element so server actions stay its own.
 */
export function FormColumn({ children }: { children: ReactNode }) {
  return <div className="flex w-full max-w-[680px] flex-col gap-page">{children}</div>;
}

/** One section of a form page: a heading, a line that says why it is asked when that helps, then its fields. `action`: one link at the heading's end. */
export function FormSection({ id, title, lede, action, children }: { id: string; title: ReactNode; lede?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <fieldset data-form-section aria-labelledby={id} className="flex min-w-0 flex-col gap-4 border-t border-base-200 pt-6 first:border-t-0 first:pt-0">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <Heading level={2} size={5} id={id}>{title}</Heading>
          {action}
        </div>
        {lede && <p className="text-secondary">{lede}</p>}
      </div>
      {children}
    </fieldset>
  );
}

/** Two fields side by side (or `three` short ones) from 32rem of form width, one above the other below it. */
export function FieldPair({ three = false, children }: { three?: boolean; children: ReactNode }) {
  return (
    <div className="@container">
      <div className={`grid grid-cols-1 gap-4 ${three ? "@lg:grid-cols-3" : "@lg:grid-cols-2"}`}>{children}</div>
    </div>
  );
}

/** Cancel, then the main job, at the bottom right of a form page. */
export function FormActions({ children }: { children: ReactNode }) {
  return <div className="flex justify-end gap-2 border-t border-base-200 pt-6 max-sm:flex-wrap max-sm:*:min-h-11 max-sm:*:flex-1">{children}</div>;
}
