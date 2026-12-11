import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, CardBody, EmptyState, Heading } from "@wizeworks/silicaui-react";
import type { ContentShelf } from "@tendline/contracts";
import { BookOpen, ChevronRight, Megaphone, Newspaper } from "@tendline/ui/icons";
import { api, getBranding } from "@/lib/api";
import { longDay } from "@/lib/format";
import { words } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.resources };
}

/**
 * CONTENT-08: the news and guides the agency posted for the public, pinned
 * first, then newest. A phone reads one column; from 768 px two.
 */
export default async function ResourcesPage() {
  const [{ lang, t, terms }, branding] = await Promise.all([words(), getBranding()]);
  const res = await api(`/public/resources?lang=${lang}`);
  if (!res.ok) throw new Error(`GET /public/resources failed with ${res.status}`);
  const { items } = (await res.json()) as ContentShelf;

  return (
    <section className="py-10 sm:py-14">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-7 px-5 sm:px-8">
        <div className="flex max-w-3xl flex-col gap-2.5">
          <Heading level={1}>{t.resources}</Heading>
          <p className="text-lg text-secondary">{t.resourcesLede(branding!.displayName)}</p>
        </div>
        {items.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState icon={<Newspaper aria-hidden />} title={t.noResources} description={t.noResourcesText} />
            </CardBody>
          </Card>
        ) : (
          <Card>
            <CardBody className="px-5 py-1 sm:px-7">
              <ul className="grid md:grid-cols-2 md:gap-x-12">
                {items.map((x) => {
                  const Icon = x.kind === "announcement" ? Megaphone : BookOpen;
                  return (
                    <li key={x.id} className="border-t border-base-300 first:border-t-0 md:[&:nth-child(2)]:border-t-0">
                      <Link href={`/resources/${x.id}`} className="group flex min-h-20 items-start gap-3.5 py-4 text-base-content no-underline">
                        <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="text-sm text-secondary">
                            {terms.contentKind[x.kind]} · {longDay(x.publishedOn, lang)}
                          </span>
                          <span className="text-lg font-semibold group-hover:text-primary">{x.title}</span>
                          {x.summary && <span className="line-clamp-3 text-secondary">{x.summary}</span>}
                        </span>
                        {x.fallback && (
                          <Badge color="neutral" variant="soft" className="shrink-0">
                            {t.resourceInEnglish}
                          </Badge>
                        )}
                        <ChevronRight aria-hidden className="mt-1 size-4.5 shrink-0 text-secondary" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </CardBody>
          </Card>
        )}
      </div>
    </section>
  );
}
