import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertDescription, Breadcrumb, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { ContentBody } from "@tendline/ui/content-body";
import { Languages, Pencil, Pin, Users } from "@tendline/ui/icons";
import { Definitions } from "@/components/definitions";
import { StateLabel } from "@/components/state-label";
import { formatDay, formatShortDay } from "@/lib/format";
import { clock } from "@/lib/visits";
import { words } from "@/lib/words";
import { getContent } from "../data";
import { ConfirmReadButton, TakeDownButton } from "../buttons";
import { audienceLine, kindLine } from "../lines";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await getContent((await params).id, undefined);
  return { title: item ? item.title : "News and library" };
}

const BY: Record<string, string> = { owner: "the owner", operations: "operations", bcba: "a BCBA" }; // slop-ok: author role in a sentence

/** CONTENT-04, CONTENT-06: one item to read, in English or Spanish, with "I've read it" when it asks for a confirmation. */
export default async function ContentPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { lang } = await searchParams;
  const item = await getContent(id, lang);
  if (!item) notFound();

  const on = item.publishAt ? formatDay(item.publishAt.day) : null;
  const meta = [
    `${words.contentKind[item.kind]}${item.authorRole ? ` from ${BY[item.authorRole]}` : ""}`,
    on,
    item.kind === "announcement" && item.endsOn ? `until ${formatShortDay(item.endsOn)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const other = item.lang === "es" ? "en" : "es";
  const confirmedOld = item.confirmedVersion !== null && item.liveVersion !== null && item.confirmedVersion < item.liveVersion;
  const live = item.status === "live";

  return (
    <article aria-labelledby="item-title" className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/library">News and library</Link></li>
        <li><span aria-current="page">{item.title}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 id="item-title" className="flex items-center gap-2">
            {item.pinned && <Pin aria-label="Pinned" className="size-5 shrink-0 text-primary" />}
            {item.title}
          </h1>
          <p className="text-secondary">{meta}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {item.hasSpanish && (
            <Link href={`/library/${id}?lang=${other}`} lang={other} className="btn">
              <Languages aria-hidden />
              {other === "es" ? "Español" : "English"}
            </Link>
          )}
          {item.canEdit && item.status !== "archived" && (
            <Link href={`/library/${id}/edit`} className="btn">
              <Pencil aria-hidden />
              Edit
            </Link>
          )}
        </div>
      </header>

      {item.fallback && (
        <Alert color="info" variant="soft">
          <AlertDescription>This item has no Spanish version yet, so it shows in English.</AlertDescription>
        </Alert>
      )}
      {item.canEdit && !live && (
        <Alert color={item.status === "draft" ? "warning" : "info"} variant="soft">
          <AlertDescription>
            {item.status === "draft" && "This is a draft. Nobody else sees it until you publish it."}
            {item.status === "scheduled" && item.publishAt && `This goes out ${formatDay(item.publishAt.day)} at ${clock(item.publishAt.time)}. Until then nobody else sees it.`}
            {item.status === "ended" && "This announcement is past its last day. It no longer shows to anyone."}
            {item.status === "archived" && "This item was taken down. Nobody else sees it."}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card>
          <CardBody className="gap-4 p-5 sm:p-8">
            <div lang={item.lang}>
              <ContentBody blocks={item.body} />
            </div>
          </CardBody>
        </Card>

        <div className="flex flex-col gap-5">
          {item.requireConfirm && live && item.addressedToMe && (
            <Card>
              <CardBody className="gap-3">
                <Heading level={2} className="text-lg">Confirm you&apos;ve read this</Heading>
                {item.confirmedAt && !confirmedOld ? (
                  <StateLabel text={`Confirmed ${formatShortDay(item.confirmedAt.day)}, ${clock(item.confirmedAt.time)}`} tone="ok" />
                ) : (
                  <>
                    <p className="text-secondary">
                      {confirmedOld
                        ? `You confirmed an earlier version on ${formatShortDay(item.confirmedAt!.day)}. It has changed since.`
                        : `I've read "${item.title}" and how it applies to my work.`}
                    </p>
                    <ConfirmReadButton id={id} again={confirmedOld} />
                    <p className="text-sm text-secondary">Your confirmation records this version{item.versionOn ? ` (${formatShortDay(item.versionOn)})` : ""} and the time.</p>
                  </>
                )}
              </CardBody>
            </Card>
          )}

          {item.canEdit && (
            <>
              <Definitions
                rows={[
                  ["Kind", kindLine(item)],
                  ["Who sees it", audienceLine(item.audience, item.regions)],
                  ["Languages", item.hasSpanish ? "English and Spanish" : "English only"],
                  ["Read and confirm", item.requireConfirm ? "Required" : "Not asked"],
                ]}
              />
              <div className="flex flex-wrap gap-2">
                {item.liveVersion !== null && (
                  <Link href={`/library/${id}/confirmations`} className="btn">
                    <Users aria-hidden />
                    {item.requireConfirm ? "Who has confirmed" : "Who has read it"}
                  </Link>
                )}
                {item.status !== "archived" && <TakeDownButton id={id} />}
              </div>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
