import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Alert, AlertDescription } from "@wizeworks/silicaui-react";
import type { ContentPage } from "@tendline/contracts";
import { ContentBody } from "@tendline/ui/content-body";
import { LOCALES } from "@tendline/i18n";
import { Languages } from "@tendline/ui/icons";
import { ARTICLE, LanguageLink, PAGE, TopBar } from "@/components/top-bar";
import { apiJson } from "@/lib/api";
import { longDay } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";

type Params = { params: Promise<{ id: string }> };

/** Fetched once per request: the tab title and the page share it. */
const getPage = cache(async (id: string) => apiJson<ContentPage>(`/portal/content/${encodeURIComponent(id)}`));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const page = await getPage((await params).id);
  return page ? { title: page.title } : {};
}

/**
 * CONTENT-02, CONTENT-06: one news item or guide the agency wrote for families
 * or facilities, in the person's language, or in English with a note when the
 * Spanish is missing.
 */
export default async function LibraryPage({ params }: Params) {
  const me = await signedIn();
  const { id } = await params;
  const page = await getPage(id);
  if (!page) notFound();
  const { lang, t, terms } = await words(me);
  const today = await readerToday();
  const other = lang === "en" ? "es" : "en";
  const line = [terms.contentKind[page.kind], t.publishedOn(longDay(page.publishedOn, lang, today)), page.endsOn ? t.shownUntil(longDay(page.endsOn, lang, today)) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <TopBar
        back={{ href: "/documents", label: t.backToDocuments }}
        title={page.title}
        language={<LanguageLink to={other} label={t.otherLanguage} back={`/library/${page.id}`} />}
        className={ARTICLE}
      />
      <main className={`${PAGE} ${ARTICLE} flex flex-col gap-4 md:gap-5`}>
        <p className="text-sm text-secondary">{line}</p>
        {page.fallback && (
          <Alert color="info" variant="soft" className="max-w-prose">
            <Languages aria-hidden />
            <AlertDescription>{t.contentFallback}</AlertDescription>
          </Alert>
        )}
        <article lang={page.lang}>
          <ContentBody blocks={page.body} media={{ href: (m) => `/library/${id}/media/${m}`, locale: LOCALES[page.lang] }} />
        </article>
      </main>
    </>
  );
}
