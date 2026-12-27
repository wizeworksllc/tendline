import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { CONTENT_AUDIENCES, CONTENT_FILTER_AUDIENCES, CONTENT_VIEWS, listSort, sortRows, type ContentRow, type ContentView } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import { Newspaper, Pin, Plus } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { AskDialog } from "./questions/dialogs";
import { IndexList, OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows, SortHead } from "@/components/list-parts";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { listContent } from "./data";
import { CONTENT_SORT_START, CONTENT_SORTS, contentColumns, type ContentSort } from "./filters";
import { audienceLine, audienceShort, kindLine } from "./lines";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.library.title };
}

/** What the office sees in the Status column: short badges (D-62). */
function officeState(r: ContentRow, t: StaffWords) {
  const w = t.office.library;
  if (r.status === "draft") return <StateLabel text={w.draft} tone="muted" />;
  if (r.status === "archived") return <StateLabel text={w.takenDown} tone="muted" />;
  if (r.status === "ended") return <StateLabel text={w.ended} tone="muted" />;
  // D-62: the badge says "Scheduled"; the day and time it goes out sit in the Published column.
  if (r.status === "scheduled") return <StateLabel text={w.scheduled} tone="waiting" />;
  const spanishMissing = !r.spanish && r.audience.some((a) => a === "family" || a === "facility" || a === "public");
  // Each state is one short badge on its own line; the cell keeps them from wrapping.
  return (
    <span className="flex min-w-max flex-col items-start gap-1">
      {r.requireConfirm && r.sentTo !== null && r.confirmed !== null && (
        <StateLabel text={w.confirmedBy(r.confirmed, r.sentTo)} tone={r.confirmed === r.sentTo ? "ok" : "warning"} />
      )}
      {spanishMissing && <StateLabel text={w.spanishMissing} tone="warning" />}
      {!r.requireConfirm && !spanishMissing && <StateLabel text={w.publishedState} tone="ok" />}
    </span>
  );
}

/** What a reader sees: new, changed, or waiting for their confirmation. */
function readerState(r: ContentRow, t: StaffWords) {
  const w = t.office.library;
  if (r.requireConfirm && !r.confirmedByMe) return <StateLabel text={w.confirmIt} tone="warning" />;
  if (r.updated) return <StateLabel text={w.updated} tone="waiting" />;
  if (r.unread) return <StateLabel text={w.new} tone="waiting" />;
  if (r.confirmedByMe) return <StateLabel text={w.confirmed} tone="ok" />;
  return <StateLabel text={w.read} tone="muted" />;
}

/**
 * CONTENT-01, CONTENT-02, CONTENT-08: announcements and library articles. The office sees every item; others see what is addressed to them.
 * D-131, D-159, the index page standard: the kind of item and who sees it are filters in the search bar; words find a title.
 */
export default async function LibraryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const { t, terms: names, f } = await getWords();
  const w = t.office.library;
  const view: ContentView = CONTENT_VIEWS.find((v) => v === raw.view) ?? "all";
  const audience = CONTENT_AUDIENCES.find((a) => a === raw.audience);
  const [list, everything] = await Promise.all([listContent(view, audience), audience ? listContent("all", undefined) : null]);
  const all = everything ?? (view === "all" ? list : await listContent("all", undefined));
  const office = list.canPublish;
  // The list comes with what is pinned first, then the newest: that is how it starts. A column picked replaces it.
  const shown = raw.sort
    ? sortRows(list.items, listSort(raw.sort, CONTENT_SORTS, CONTENT_SORT_START), {
        title: (r) => r.title,
        status: (r) => (office ? r.status : r.requireConfirm && !r.confirmedByMe ? 0 : r.updated || r.unread ? 1 : 2),
        published: (r) => r.publishAt && `${r.publishAt.day}T${r.publishAt.time}`,
      })
    : list.items;
  const columns = contentColumns(t);
  const head = (key: ContentSort, className?: string) => <SortHead column={columns[key]} start={CONTENT_SORT_START} {...(className ? { className } : {})} />;
  const empty = (searched: boolean) => (
    <Card>
      <CardBody>
        <EmptyState
          icon={<Newspaper aria-hidden />}
          title={searched ? w.noMatch : view === "draft" ? w.noDrafts : w.nothing}
          description={searched ? w.fewerWords : office ? w.emptyOffice : w.emptyReader}
        />
      </CardBody>
    </Card>
  );

  const views = CONTENT_VIEWS.filter((v) => office || v !== "draft");
  // Who sees it counts every kind of item, so each choice says what picking it would leave.
  const audiences = office
    ? [
        { value: "", label: w.allAudiences, count: all.counts.all },
        ...CONTENT_FILTER_AUDIENCES.map((a) => ({ value: a, label: names.contentAudience[a], count: all.items.filter((i) => i.audience.includes(a)).length })),
      ]
    : [];

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={w.title}
        description={office ? w.ledeOffice : w.ledeReader}
        actions={
          // CONTENT-10: questions to the office. The office answers them; anyone else asks here.
          <>
            <Link href="/library/questions" className="btn">{t.work.questions.see}</Link>
            {office ? (
              <Link href="/library/new" className="btn btn-primary">
                <Plus aria-hidden />
                {w.newItem}
              </Link>
            ) : (
              <AskDialog color="primary" />
            )}
          </>
        }
      />

      <ListSearch>
        <IndexList
          toolbar={
            <IndexFilters
              filters={[
                { key: "view", label: w.kindOfItem, icon: "kind", start: "all", options: views.map((v) => ({ value: v, label: names.contentView[v], count: list.counts[v] })) },
                ...(audiences.length ? [{ key: "audience", label: w.whoSees, icon: "people" as const, options: audiences }] : []),
              ]}
              sorts={{ columns: Object.values(columns), start: CONTENT_SORT_START }}
              find="findTitle"
            />
          }
        >
          {shown.length ? (
            <ListRows rows={shown.map((r) => ({ id: r.id, text: r.title }))} empty={empty(true)}>
              <Card className="@container">
          <Table size="sm" stack="xl">
            <caption className="sr-only">{w.caption}</caption>
            <thead>
              <tr>
                {head("title")}
                {office && <th scope="col" className="hidden @4xl:table-cell">{w.whoSees}</th>}
                {head("status")}
                {head("published", "text-end")}
                <OpenHead label={t.shared.index.open} />
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <RowShown key={r.id} id={r.id}>
                <tr className="row-link-host">
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <span className="flex items-center gap-1.5">
                        {r.pinned && <Pin aria-label={w.pinned} className="size-4 shrink-0 text-primary" />}
                        <Link href={`/library/${r.id}`} className={`row-link link link-hover ${r.unread || r.updated ? "font-bold" : "font-semibold"}`}>
                          {r.title}
                        </Link>
                      </span>
                      <span className="text-sm text-secondary">{kindLine(r, t, names, f)}</span>
                      {/* Narrower than a full table: who sees it goes under the title. */}
                      {office && (
                        <span className="text-sm text-secondary @4xl:hidden" title={audienceLine(r.audience, r.regions, names)}>
                          {w.whoSees}: <span aria-hidden>{audienceShort(r.audience, r.regions, t, names)}</span>
                          <span className="sr-only">{audienceLine(r.audience, r.regions, names)}</span>
                        </span>
                      )}
                    </span>
                  </th>
                  {office && (
                    <td data-label={w.whoSees} className="hidden text-sm whitespace-nowrap @4xl:table-cell" title={audienceLine(r.audience, r.regions, names)}>
                      <span aria-hidden>{audienceShort(r.audience, r.regions, t, names)}</span>
                      <span className="sr-only">{audienceLine(r.audience, r.regions, names)}</span>
                    </td>
                  )}
                  <td className="whitespace-nowrap">{office ? officeState(r, t) : readerState(r, t)}</td>
                  <td data-label={w.published} className="text-end tabular-nums whitespace-nowrap">
                    {r.publishAt ? (
                      r.status === "scheduled" ? (
                        <span className="flex flex-col items-end">
                          {f.dateShort(r.publishAt.day)}
                          <span className="text-sm text-secondary">{f.clock(r.publishAt.time)}</span>
                        </span>
                      ) : (
                        f.dateShort(r.publishAt.day)
                      )
                    ) : (
                      "–"
                    )}
                  </td>
                  <OpenCell />
                </tr>
                </RowShown>
              ))}
            </tbody>
          </Table>
              </Card>
            </ListRows>
          ) : (
            empty(false)
          )}
        </IndexList>
      </ListSearch>
      {office && (
        <p className="text-sm text-secondary">
          {w.footnote}
        </p>
      )}
    </div>
  );
}
