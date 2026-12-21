import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody } from "@wizeworks/silicaui-react";
import type { ContentPage, ContentShelf } from "@tendline/contracts";
import { ContentBody } from "@tendline/ui/content-body";
import { LOCALES } from "@tendline/i18n";
import { AlertTriangle, CircleCheck, Languages } from "@tendline/ui/icons";
import { ContentPanel } from "@/components/content-panel";
import { LanguageLink, PAGE, READING, TopBar } from "@/components/top-bar";
import { api, apiJson } from "@/lib/api";
import { longDay } from "@/lib/format";
import { words } from "@/lib/lang";
import { openedFrom } from "@/lib/places";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { ConfirmForm } from "./confirm-form";

type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> };

/** Fetched once per request: the tab title and the page share it. */
const getPage = cache(async (id: string) => apiJson<ContentPage>(`/portal/content/${encodeURIComponent(id)}`));

/** The agency's news and guides this person can open, in its own order. A failed call leaves More guides out. */
async function getShelf(): Promise<ContentShelf["items"]> {
  const res = await api("/portal/content");
  return res.ok ? ((await res.json()) as ContentShelf).items : [];
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const page = await getPage((await params).id);
  return page ? { title: page.title } : {};
}

/**
 * CONTENT-02, CONTENT-06: one news item or guide the agency wrote for families
 * or facilities, in the person's language, or in English with a note when the
 * Spanish is missing. CONTENT-04: when the agency asks, the person confirms they read it.
 * Back returns to the place it was opened from (`?from=help`), and under it are up to three more of its kind.
 */
export default async function LibraryPage({ params, searchParams }: Params) {
  const me = await signedIn();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [page, shelf] = await Promise.all([getPage(id), getShelf()]);
  if (!page) notFound();
  const others = shelf.filter((x) => x.kind === page.kind && x.id !== page.id);
  const from = openedFrom(query.from);
  const self = from.key === "documents" ? `/library/${page.id}` : `/library/${page.id}?from=${from.key}`;
  const { lang, t } = await words(me);
  const today = await readerToday();
  const other = lang === "en" ? "es" : "en";
  const line = [t.itemKind[page.kind], t.publishedOn(longDay(page.publishedOn, lang, today)), page.endsOn ? t.shownUntil(longDay(page.endsOn, lang, today)) : null, page.kind === "article" ? t.readMinutes(page.readMinutes) : null, page.confirm?.askedBy ? t.askedBy(page.confirm.askedBy.name, page.confirm.askedBy.title) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <TopBar
        back={{ href: from.href, label: t.backTo(t[from.key]) }}
        title={page.title}
        language={<LanguageLink to={other} label={t.otherLanguage} back={self} />}
        className={READING}
      />
      {/* A phone and a tablet read one column: the item, then More guides. From 1024 px the item and the confirm are
          cards on the left and More guides is a side panel (D-105). */}
      <main className={`${PAGE} ${READING} flex flex-col gap-4 md:gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-x-6 xl:grid-cols-[minmax(0,1fr)_24rem]`}>
        <p className="text-sm text-secondary lg:col-span-2">{line}</p>
        <div className="flex min-w-0 flex-col gap-4 md:gap-5">
        {page.fallback && (
          <Alert color="info" variant="soft" className="max-w-prose">
            <Languages aria-hidden />
            <AlertDescription>{t.contentFallback}</AlertDescription>
          </Alert>
        )}
        {page.confirm?.again && (
          <Alert color="warning" variant="soft" className="max-w-prose">
            <AlertTriangle aria-hidden />
            <AlertContent>
              <AlertTitle>{t.changedSince}</AlertTitle>
              <AlertDescription>{t.changedSinceText}</AlertDescription>
            </AlertContent>
          </Alert>
        )}
        <Card className="max-lg:contents">
          <CardBody className="max-lg:contents">
            <article lang={page.lang}>
              <ContentBody blocks={page.body} media={{ href: (m) => `/library/${id}/media/${m}`, locale: LOCALES[page.lang] }} />
            </article>
          </CardBody>
        </Card>
        {page.confirm?.confirmedOn && (
          <Alert color="success" variant="soft" role="status" className="max-w-prose">
            <CircleCheck aria-hidden />
            <AlertContent>
              <AlertTitle>{t.confirmedOn(longDay(page.confirm.confirmedOn, lang, today))}</AlertTitle>
              <AlertDescription>{t.confirmedText}</AlertDescription>
            </AlertContent>
          </Alert>
        )}
        {page.confirm && !page.confirm.confirmedOn && (
          <Card className="max-lg:contents">
            <CardBody className="max-lg:contents">
              <ConfirmForm id={page.id} again={page.confirm.again} lang={lang} />
            </CardBody>
          </Card>
        )}
        </div>
        {others.length > 0 && (
          <ContentPanel
            id="more-of-kind"
            heading={t.moreOfKind[page.kind]}
            items={others}
            from={from.key}
            seeAll={
              page.kind === "article"
                ? { href: "/documents#shelf-guides", label: t.seeAllGuides(others.length + 1) }
                : { href: "/documents#shelf-news", label: t.seeAllNews(others.length + 1) }
            }
          />
        )}
      </main>
    </>
  );
}
