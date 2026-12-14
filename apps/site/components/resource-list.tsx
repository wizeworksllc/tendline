import Link from "next/link";
import { Badge, Card, CardBody } from "@wizeworks/silicaui-react";
import type { ContentSummary } from "@tendline/contracts";
import type { Lang, SiteWords, Terms } from "@tendline/i18n";
import { BookOpen, ChevronRight, Megaphone } from "@tendline/ui/icons";
import { longDay } from "@/lib/format";

/**
 * CONTENT-08: the agency's public news and guides as one list, each row the
 * full width of the card and one link (D-64): the kind and date, the title,
 * two lines of the summary, and the arrow at the far right.
 */
export function ResourceList({ items, t, terms, lang }: { items: ContentSummary[]; t: SiteWords; terms: Terms; lang: Lang }) {
  return (
    <Card>
      <CardBody className="px-5 py-1 sm:px-7">
        <ul className="flex flex-col">
          {items.map((x) => {
            const Icon = x.kind === "announcement" ? Megaphone : BookOpen;
            return (
              <li key={x.id} className="border-t border-base-300 first:border-t-0">
                <Link href={`/resources/${x.id}`} className="group flex min-h-20 items-start gap-3.5 py-4 text-base-content no-underline">
                  <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-sm text-secondary">
                      {terms.contentKind[x.kind]} · {longDay(x.publishedOn, lang)}
                    </span>
                    <span className="text-lg font-semibold group-hover:text-primary">{x.title}</span>
                    {x.summary && <span className="line-clamp-2 max-w-4xl text-secondary">{x.summary}</span>}
                  </span>
                  {x.fallback && (
                    <Badge color="neutral" variant="soft" className="shrink-0 self-center">
                      {t.resourceInEnglish}
                    </Badge>
                  )}
                  <ChevronRight aria-hidden className="size-5 shrink-0 self-center text-secondary group-hover:text-primary" />
                </Link>
              </li>
            );
          })}
        </ul>
      </CardBody>
    </Card>
  );
}
