import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { ContentDetail } from "@tendline/contracts";
import { LOCALES, type Lang } from "@tendline/i18n";
import { ContentBody } from "@tendline/ui/content-body";
import { AlertTriangle, ChevronRight, CircleAlert, CircleCheck, Languages, Newspaper } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { SavedCopy } from "../saved-copy";
import { ConfirmFooter } from "./confirm-form";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> };

const asLang = (v: string | undefined): Lang | null => (v === "en" || v === "es" ? v : null);

/**
 * Opening the item records the read (CONTENT-04), so the tab title and the page
 * share one fetch per request.
 */
const getItem = cache(async (id: string, lang: Lang): Promise<ContentDetail | null> => {
  const res = await api(`/content/${encodeURIComponent(id)}?lang=${lang}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /content/{id} failed with ${res.status}`);
  return (await res.json()) as ContentDetail;
});

/** The tab title is the item's title, an office announcement, never about a client. */
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ id }, query, w] = await Promise.all([params, searchParams, getWords()]);
  const item = await getItem(id, asLang(query.lang) ?? w.lang);
  return { title: item?.title ?? w.t.library.title };
}

/**
 * CONTENT-03 to CONTENT-06: one announcement or library article. The reader's
 * language, or the other one when the author wrote it; English with a note when
 * Spanish is missing. A confirmation, when the office asks for one, is the screen's one action.
 */
export default async function ArticlePage({ params, searchParams }: Props) {
  const [{ id }, query, w] = await Promise.all([params, searchParams, getWords()]);
  const { t, terms, f } = w;
  const item = await getItem(id, asLang(query.lang) ?? w.lang);
  const back = <BackLink href="/library" label={t.library.backToNews} />;

  if (!item) {
    return (
      <>
        <AppBar start={back} title={t.library.title} />
        <main className={`${PAGE} pb-28 lg:pb-12`}>
          <Card>
            <CardBody>
              <EmptyState icon={<Newspaper aria-hidden />} title={t.library.notFound} description={t.library.notFoundText} />
            </CardBody>
          </Card>
        </main>
      </>
    );
  }

  const other: Lang = item.lang === "es" ? "en" : "es";
  const owed = item.requireConfirm && item.status === "live" && (item.confirmedVersion === null || item.confirmedVersion < item.liveVersion!);
  const again = owed && item.confirmedVersion !== null;
  const line = [
    terms.contentKind[item.kind],
    item.authorRole ? t.library.from(terms.staffRole[item.authorRole]) : null,
    item.publishAt ? t.library.published(f.shortDay(item.publishAt.day)) : null,
    item.endsOn ? t.library.until(f.shortDay(item.endsOn)) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <AppBar start={back} title={<span lang={item.lang}>{item.title}</span>} />
      <main className={`${PAGE} flex flex-col gap-4 md:gap-5 ${owed ? "pb-6 lg:pb-12" : "pb-28 lg:pb-12"}`}>
        <SavedCopy />
        <div className="flex max-w-prose flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span className="text-sm text-secondary">{line}</span>
            {item.hasSpanish && (
              <Link href={`/library/${item.id}?lang=${other}`} lang={other} replace className="link link-hover inline-flex min-h-11 items-center text-sm font-semibold text-primary">
                {t.library.readIn[other]}
              </Link>
            )}
          </div>

          {item.fallback && (
            <Alert color="info" variant="soft">
              <Languages aria-hidden />
              <AlertDescription>{t.library.fallback}</AlertDescription>
            </Alert>
          )}
          {again ? (
            <Alert color="warning" variant="soft">
              <AlertTriangle aria-hidden />
              <AlertContent>
                <AlertTitle>{t.library.changedSince}</AlertTitle>
                <AlertDescription>{t.library.changedSinceText(f.shortDay(item.confirmedAt!.day))}</AlertDescription>
              </AlertContent>
            </Alert>
          ) : (
            item.updated && (
              <Alert color="info" variant="soft">
                <CircleAlert aria-hidden />
                <AlertDescription>{t.library.changedSinceRead}</AlertDescription>
              </Alert>
            )
          )}

          <article lang={item.lang}>
            <ContentBody blocks={item.body} media={{ href: (m) => `/library/${item.id}/media/${m}`, locale: LOCALES[item.lang] }} />
          </article>

          {item.requireConfirm && !owed && item.confirmedAt && (
            <Alert color="success" variant="soft" role="status">
              <CircleCheck aria-hidden />
              <AlertContent>
                <AlertTitle>{t.library.confirmedOn(f.shortDay(item.confirmedAt.day))}</AlertTitle>
                <AlertDescription>{t.library.confirmedText}</AlertDescription>
              </AlertContent>
            </Alert>
          )}
          {owed && !again && <p className="text-sm text-secondary">{t.library.confirmText}</p>}

          {/* CONTENT-01: up to 3 other live items of the same kind this person can open. */}
          {item.related.length > 0 && (
            <section className="flex flex-col gap-1 border-t border-base-300 pt-4">
              <Heading level={2} size={6}>{t.library.related}</Heading>
              <List>
                {item.related.map((r) => (
                  <ListRow key={r.id} className="p-0">
                    <Link href={`/library/${r.id}`} className="flex min-h-12 w-full items-center gap-3 rounded-field px-4 py-2 font-semibold text-base-content no-underline hover:bg-base-200">
                      <span className="flex-1">{r.title}</span>
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                    </Link>
                  </ListRow>
                ))}
              </List>
            </section>
          )}
        </div>
      </main>
      {owed && <ConfirmFooter id={item.id} again={again} />}
    </>
  );
}
