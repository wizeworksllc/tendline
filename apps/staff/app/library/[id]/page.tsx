import { PageNote } from "@tendline/ui/page-note";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertDescription, Card, CardBody, List, ListRow } from "@wizeworks/silicaui-react";
import { ContentBody } from "@tendline/ui/content-body";
import { LOCALES } from "@tendline/i18n";
import { Languages, Pencil, Pin } from "@tendline/ui/icons";
import { Definitions } from "@/components/definitions";
import { PageCrumbs, RecordColumns, RecordHeader, RecordSection } from "@/components/record-parts";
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
    <article aria-labelledby="item-title" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.office.library.title, href: "/library" }, { label: item.title }]} />

      {/* D-131: three buttons at most. Who read it opens from the details beside the item. */}
      <RecordHeader
        titleId="item-title"
        title={
          <span className="inline-flex items-center gap-2">
            {item.pinned && <Pin aria-label={t.office.library.pinned} className="size-5 shrink-0 text-primary" />}
            {item.title}
          </span>
        }
        facts={meta}
        actions={
          <>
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
            {item.canEdit && item.status !== "archived" && <ItemMoreMenu id={id} />}
          </>
        }
      />

      {item.fallback && (
        <PageNote color="info">
          <AlertDescription>{w.noSpanish}</AlertDescription>
        </PageNote>
      )}
      {item.canEdit && !live && (
        <PageNote color={item.status === "draft" ? "warning" : "info"}>
          <AlertDescription>
            {item.status === "draft" && w.isDraft}
            {item.status === "scheduled" && item.publishAt && w.scheduled(f.date(item.publishAt.day), f.clock(item.publishAt.time))}
            {item.status === "ended" && w.isEnded}
            {item.status === "archived" && w.isArchived}
          </AlertDescription>
        </PageNote>
      )}

      <RecordColumns
        main={
          <Card>
            <CardBody className="gap-4 p-5 sm:p-8">
              <div lang={item.lang}>
                <ContentBody blocks={item.body} media={{ href: (m) => `/library/${id}/media/${m}`, locale: LOCALES[item.lang] }} />
              </div>
            </CardBody>
          </Card>
        }
        side={
          <>
            {item.requireConfirm && live && item.addressedToMe && (
              <RecordSection id="confirm-title" title={w.confirmTitle}>
                <CardBody className="gap-3">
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
              </RecordSection>
            )}

            {item.related.length > 0 && (
              <RecordSection id="related-title" title={w.related}>
                <CardBody className="gap-1">
                  <List>
                    {item.related.map((r) => (
                      <ListRow key={r.id} className="row-link-host flex-col items-start gap-0.5 -mx-2 rounded-field px-2 py-2.5">
                        <Link href={`/library/${r.id}`} className="link link-hover font-semibold row-link">{r.title}</Link>
                        {r.publishAt && <span className="text-sm text-secondary">{f.dateShort(r.publishAt.day)}</span>}
                      </ListRow>
                    ))}
                  </List>
                </CardBody>
              </RecordSection>
            )}

            {item.canEdit && (
              <RecordSection id="details-title" title={w.details} all={item.liveVersion !== null ? { href: `/library/${id}/confirmations`, label: w.whoRead } : null} card={false}>
                <Definitions
                  layout="stack"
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
              </RecordSection>
            )}
          </>
        }
      />
    </article>
  );
}
