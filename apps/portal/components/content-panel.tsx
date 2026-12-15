import Link from "next/link";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { ContentSummary } from "@tendline/contracts";
import { BookOpen, ChevronRight, Megaphone } from "@tendline/ui/icons";
import type { Place } from "@/lib/places";

/** A panel shows this many; the rest are on Documents (D-62). */
export const SHOWN = 3;

/**
 * A card of the agency's news or guides on a page that is not a list (Help's Common questions, More guides under an
 * article): the first three, each row opening its page as a whole (D-64), then "See all N" to Documents when there are
 * more. Each row says where it was opened from, so its way back returns here.
 */
export function ContentPanel({ id, heading, items, from, seeAll }: { id: string; heading: string; items: ContentSummary[]; from: Place; seeAll: { href: string; label: string } }) {
  return (
    <Card>
      <CardBody className="gap-1 pb-2">
        <Heading level={2} size={6} id={id}>{heading}</Heading>
        <ul aria-labelledby={id} className="flex flex-col">
          {items.slice(0, SHOWN).map((x) => {
            const Icon = x.kind === "announcement" ? Megaphone : BookOpen;
            return (
              <li key={x.id} className="border-t border-base-300 first:border-t-0">
                <div className="row-link-host -mx-2 flex min-h-14 items-center gap-3 rounded-field px-2 py-3">
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-field bg-primary/10 text-primary">
                    <Icon className="size-4.5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <Link href={`/library/${x.id}?from=${from}`} className="row-link font-semibold text-base-content no-underline">
                      {x.title}
                    </Link>
                    {x.summary && <span className="line-clamp-2 text-sm text-secondary">{x.summary}</span>}
                  </span>
                  <ChevronRight aria-hidden className="size-4.5 shrink-0" />
                </div>
              </li>
            );
          })}
        </ul>
        {items.length > SHOWN && (
          <Link href={seeAll.href} className="link link-primary inline-flex min-h-11 w-fit items-center font-semibold">
            {seeAll.label}
          </Link>
        )}
      </CardBody>
    </Card>
  );
}
