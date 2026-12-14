import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertDescription, Breadcrumb, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { ContentBody } from "@tendline/ui/content-body";
import { LOCALES } from "@tendline/i18n";
import { Languages, Pencil, Pin, Users } from "@tendline/ui/icons";
import { Definitions } from "@/components/definitions";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { getContent } from "../data";
import { ConfirmReadButton, ItemMoreMenu } from "../buttons";
import { audienceLine, kindLine } from "../lines";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await getContent((await params).id, undefined);
  return { title: item ? item.title : (await getWords()).t.office.library.title };
}

/** CONTENT-04, CONTENT-06: one item to read, in English or Spanish, with "I've read it" when it asks for a confirmation. */
export default async function ContentPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { lang } = await searchParams;
  const item = await getContent(id, lang);
  if (!item) notFound();
  const { t, terms, f } = await getWords();
  const w = t.office.library.item;

  const on = item.publishAt ? f.date(item.publishAt.day) : null;
  const meta = [
    w.from(terms.contentKind[item.kind], item.authorRole),
    on,
    item.kind === "announcement" && item.endsOn ? w.until(f.dateShort(item.endsOn)) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const other = item.lang === "es" ? "en" : "es";
  const confirmedOld = item.confirmedVersion !== null && item.liveVersion !== null && item.confirmedVersion < item.liveVersion;
  const live = item.status === "live";

  return (
    <article aria-labelledby="item-title" className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/library">{t.office.library.title}</Link></li>
        <li><span aria-current="page">{item.title}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 id="item-title" className="flex items-center gap-2">
            {item.pinned && <Pin aria-label={t.office.library.pinned} className="size-5 shrink-0 text-primary" />}
            {item.title}
          </h1>
          <p className="text-secondary">{meta}</p>
        </div>
        {/* Every action for the item is up here, at the header's size, so none hides under the side column. */}
        <div className="flex shrink-0 flex-wrap gap-2 max-sm:w-full max-sm:*:flex-1">
          {item.hasSpanish && (
            <Link href={`/library/${id}?lang=${other}`} lang={other} className="btn">
              <Languages aria-hidden />
              {other === "es" ? "Español" : "English"}
            </Link>
          )}
          {item.canEdit && item.status !== "archived" && (
            <Link href={`/library/${id}/edit`} className="btn">
              <Pencil aria-hidden />
              {w.edit}
            </Link>
          )}
          {item.canEdit && item.liveVersion !== null && (
            <Link href={`/library/${id}/confirmations`} className="btn">
              <Users aria-hidden />
              {item.requireConfirm && item.confirmed !== null && item.sentTo !== null ? w.confirmedOf(item.confirmed, item.sentTo) : w.whoRead}
            </Link>
          )}
          {item.canEdit && item.status !== "archived" && <ItemMoreMenu id={id} />}
        </div>
      </header>

      {item.fallback && (
        <Alert color="info" variant="soft">
          <AlertDescription>{w.noSpanish}</AlertDescription>
        </Alert>
      )}
      {item.canEdit && !live && (
        <Alert color={item.status === "draft" ? "warning" : "info"} variant="soft">
          <AlertDescription>
            {item.status === "draft" && w.isDraft}
            {item.status === "scheduled" && item.publishAt && w.scheduled(f.date(item.publishAt.day), f.clock(item.publishAt.time))}
            {item.status === "ended" && w.isEnded}
            {item.status === "archived" && w.isArchived}
          </AlertDescription>
        </Alert>
      )}

      {/* Wide screens keep the body to a reading width with the side panel beside it. */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)] 2xl:grid-cols-[minmax(0,56rem)_minmax(20rem,26rem)]">
        <Card>
          <CardBody className="gap-4 p-5 sm:p-8">
            <div lang={item.lang}>
              <ContentBody blocks={item.body} media={{ href: (m) => `/library/${id}/media/${m}`, locale: LOCALES[item.lang] }} />
            </div>
          </CardBody>
        </Card>

        <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 xl:grid-cols-1">
          {item.requireConfirm && live && item.addressedToMe && (
            <Card>
              <CardBody className="gap-3">
                <Heading level={2} size={5}>{w.confirmTitle}</Heading>
                {item.confirmedAt && !confirmedOld ? (
                  // D-62: a short badge, with the day and time beside it.
                  <StateLabel text={t.office.library.confirmed} tone="ok" note={`${f.dateShort(item.confirmedAt.day)}, ${f.clock(item.confirmedAt.time)}`} />
                ) : (
                  <>
                    <p className="text-secondary">
                      {confirmedOld
                        ? w.earlier(f.dateShort(item.confirmedAt!.day))
                        : w.statement(item.title)}
                    </p>
                    <ConfirmReadButton id={id} again={confirmedOld} />
                    <p className="text-sm text-secondary">{w.records(item.versionOn ? f.dateShort(item.versionOn) : null)}</p>
                  </>
                )}
              </CardBody>
            </Card>
          )}

          {item.related.length > 0 && (
            <Card>
              <CardBody className="gap-1">
                <Heading level={2} size={5}>{w.related}</Heading>
                <List>
                  {item.related.map((r) => (
                    <ListRow key={r.id} className="row-link-host flex-col items-start gap-0.5 -mx-2 rounded-field px-2 py-2.5">
                      <Link href={`/library/${r.id}`} className="link link-hover font-semibold row-link">{r.title}</Link>
                      {r.publishAt && <span className="text-sm text-secondary">{f.dateShort(r.publishAt.day)}</span>}
                    </ListRow>
                  ))}
                </List>
              </CardBody>
            </Card>
          )}

          {item.canEdit && (
            <Definitions
              rows={[
                [w.kind, kindLine(item, t, terms, f)],
                [t.office.library.whoSees, audienceLine(item.audience, item.regions, terms)],
                [w.languages, item.hasSpanish ? w.both : w.englishOnly],
                [
                  w.readConfirm,
                  !item.requireConfirm ? w.notAsked : item.confirmed !== null && item.sentTo !== null ? w.requiredCount(item.confirmed, item.sentTo) : w.required,
                ],
              ]}
            />
          )}
        </div>
      </div>
    </article>
  );
}
