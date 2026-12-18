import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Input, Table } from "@wizeworks/silicaui-react";
import { CONTENT_AUDIENCES, CONTENT_VIEWS, type ContentAudience, type ContentRow, type ContentView } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import { Newspaper, Pin, Plus, Search } from "@tendline/ui/icons";
import { FilterPills } from "@/components/filter-pills";
import { PageHeader } from "@tendline/ui/page-header";
import { AskDialog } from "./questions/dialogs";
import { StateLabel } from "@/components/state-label";
import { StatusTabs } from "@/components/status-tabs";
import { getWords } from "@/lib/lang";
import { listContent } from "./data";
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

/** CONTENT-01, CONTENT-02, CONTENT-08: announcements and library articles. The office sees every item; others see what is addressed to them. */
export default async function LibraryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const { t, terms: names, f } = await getWords();
  const w = t.office.library;
  const view: ContentView = CONTENT_VIEWS.find((v) => v === raw.view) ?? "all";
  const audience = CONTENT_AUDIENCES.find((a) => a === raw.audience);
  const [list, everything] = await Promise.all([listContent(view, audience), audience ? listContent("all", undefined) : null]);
  const all = everything ?? (view === "all" ? list : await listContent("all", undefined));
  const office = list.canPublish;
  // Titles are not about clients, so the search can live in the address.
  const q = raw.q?.trim().slice(0, 80) ?? "";
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = terms.length ? list.items.filter((r) => terms.every((x) => r.title.toLowerCase().includes(x))) : list.items;

  const href = (v: ContentView, a: ContentAudience | undefined) => {
    const q = new URLSearchParams(Object.entries({ view: v === "all" ? undefined : v, audience: a }).filter(([, x]) => x) as [string, string][]).toString();
    return `/library${q ? `?${q}` : ""}`;
  };
  const views = CONTENT_VIEWS.filter((v) => office || v !== "draft");
  const audiences: ContentAudience[] = ["consultant", "bcba", "crisis", "family", "facility", "public"];

  return (
    <div className="flex flex-col gap-6">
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

      <StatusTabs label={w.kindOfItem} tabs={views.map((v) => ({ label: names.contentView[v], href: href(v, audience), count: list.counts[v], current: v === view }))}>
        <form role="search" action="/library" className="relative w-full sm:w-72">
          {view !== "all" && <input type="hidden" name="view" value={view} />}
          {audience && <input type="hidden" name="audience" value={audience} />}
          <label htmlFor="library-q" className="sr-only">{w.search}</label>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secondary" />
          <Input id="library-q" name="q" type="search" defaultValue={q} placeholder={w.search} className="w-full pl-9" enterKeyHint="search" />
        </form>
      </StatusTabs>

      {office && (
        <FilterPills
          label={w.whoSees}
          pills={[
            { label: w.allAudiences, href: href(view, undefined), count: all.counts.all, current: !audience },
            ...audiences.map((a) => ({ label: names.contentAudience[a], href: href(view, a), count: all.items.filter((i) => i.audience.includes(a)).length, current: a === audience })),
          ]}
        />
      )}

      <Card className="@container">
        {shown.length ? (
          <Table size="sm" stack="xl">
            <caption className="sr-only">{w.caption}</caption>
            <thead>
              <tr>
                <th scope="col">{w.itemTitle}</th>
                {office && <th scope="col" className="hidden @4xl:table-cell">{w.whoSees}</th>}
                <th scope="col">{w.status}</th>
                <th scope="col" className="text-end">{w.published}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="row-link-host">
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
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <EmptyState
              icon={<Newspaper aria-hidden />}
              title={q ? w.noMatch : view === "draft" ? w.noDrafts : w.nothing}
              description={
                q ? w.fewerWords : office ? w.emptyOffice : w.emptyReader
              }
            />
          </CardBody>
        )}
      </Card>
      {office && (
        <p className="text-sm text-secondary">
          {w.footnote}
        </p>
      )}
    </div>
  );
}
