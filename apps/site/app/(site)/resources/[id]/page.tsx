import { PageNote } from "@tendline/ui/page-note";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AlertDescription, Breadcrumb, Heading } from "@wizeworks/silicaui-react";
import type { ContentPage } from "@tendline/contracts";
import { LOCALES, type Lang } from "@tendline/i18n";
import { ContentBody } from "@tendline/ui/content-body";
import { Languages } from "@tendline/ui/icons";
import { api } from "@/lib/api";
import { longDay } from "@/lib/format";
import { words } from "@/lib/lang";

type Params = { params: Promise<{ id: string }> };

/** One public page, in the visitor's language. Fetched once per request: the title and the page share it. */
const getPage = cache(async (id: string, lang: Lang): Promise<ContentPage | null> => {
  const res = await api(`/public/resources/${encodeURIComponent(id)}?lang=${lang}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /public/resources/{id} failed with ${res.status}`);
  return (await res.json()) as ContentPage;
});

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const [{ id }, { lang }] = await Promise.all([params, words()]);
  const page = await getPage(id, lang);
  return page ? { title: page.title } : {};
}

/**
 * CONTENT-08: one news item or guide the agency posted for the public. English
 * with a note when the visitor reads Spanish and the author wrote none.
 */
export default async function ResourcePage({ params }: Params) {
  const [{ id }, { lang, t, terms }] = await Promise.all([params, words()]);
  const page = await getPage(id, lang);
  if (!page) notFound();
  const line = [terms.contentKind[page.kind], t.resourcePosted(longDay(page.publishedOn, lang)), page.endsOn ? t.resourceUntil(longDay(page.endsOn, lang)) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="py-10 sm:py-14">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 sm:px-8">
        <Breadcrumb aria-label={t.resources} className="text-sm">
          <li>
            <Link href="/resources">{t.resources}</Link>
          </li>
          <li>
            <span aria-current="page" lang={page.lang}>{page.title}</span>
          </li>
        </Breadcrumb>
        <div className="flex max-w-3xl flex-col gap-2.5">
          <Heading level={1} lang={page.lang}>{page.title}</Heading>
          <p className="text-secondary">{line}</p>
        </div>
        {page.fallback && (
          <PageNote color="info" className="max-w-3xl" icon={<Languages aria-hidden />}>
            <AlertDescription>{t.resourceFallback}</AlertDescription>
          </PageNote>
        )}
        <article lang={page.lang}>
          <ContentBody blocks={page.body} media={{ href: (m) => `/resources/${id}/media/${m}`, locale: LOCALES[page.lang] }} />
        </article>
        <Link href="/resources" className="link link-hover inline-flex min-h-11 items-center self-start font-semibold text-primary">
          {t.allResources}
        </Link>
      </div>
    </section>
  );
}
