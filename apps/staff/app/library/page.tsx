import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Input, Table } from "@wizeworks/silicaui-react";
import { CONTENT_AUDIENCES, CONTENT_VIEWS, type ContentAudience, type ContentRow, type ContentView } from "@tendline/contracts";
import { Newspaper, Pin, Plus, Search } from "@tendline/ui/icons";
import { FilterPills } from "@/components/filter-pills";
import { PageHeader } from "@/components/page-header";
import { StateLabel } from "@/components/state-label";
import { StatusTabs } from "@/components/status-tabs";
import { formatShortDay } from "@/lib/format";
import { clock } from "@/lib/visits";
import { words } from "@/lib/words";
import { listContent } from "./data";
import { audienceLine, kindLine } from "./lines";

export const metadata: Metadata = { title: "News and library" };

/** What the office sees in the Status column. */
function officeState(r: ContentRow) {
  if (r.status === "draft") return <StateLabel text="Draft" tone="muted" />;
  if (r.status === "archived") return <StateLabel text="Taken down" tone="muted" />;
  if (r.status === "ended") return <StateLabel text="Ended" tone="muted" />;
  if (r.status === "scheduled") return <StateLabel text={`Goes out ${formatShortDay(r.publishAt!.day)}, ${clock(r.publishAt!.time)}`} tone="waiting" />;
  const spanishMissing = !r.spanish && r.audience.some((a) => a === "family" || a === "facility" || a === "public");
  return (
    <span className="flex flex-col items-start gap-1">
      {r.requireConfirm && r.sentTo !== null && (
        <StateLabel text={`Confirmed by ${r.confirmed} of ${r.sentTo}`} tone={r.confirmed === r.sentTo ? "ok" : "warning"} />
      )}
      {spanishMissing && <StateLabel text="Spanish version missing" tone="warning" />}
      {!r.requireConfirm && !spanishMissing && <StateLabel text="Published" tone="ok" />}
    </span>
  );
}

/** What a reader sees: new, changed, or waiting for their confirmation. */
function readerState(r: ContentRow) {
  if (r.requireConfirm && !r.confirmedByMe) return <StateLabel text="Confirm you've read it" tone="warning" />;
  if (r.updated) return <StateLabel text="Updated" tone="waiting" />;
  if (r.unread) return <StateLabel text="New" tone="waiting" />;
  if (r.confirmedByMe) return <StateLabel text="Confirmed" tone="ok" />;
  return <StateLabel text="Read" tone="muted" />;
}

/** CONTENT-01, CONTENT-02, CONTENT-08: announcements and library articles. The office sees every item; others see what is addressed to them. */
export default async function LibraryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const view: ContentView = CONTENT_VIEWS.find((v) => v === raw.view) ?? "all";
  const audience = CONTENT_AUDIENCES.find((a) => a === raw.audience);
  const [list, everything] = await Promise.all([listContent(view, audience), audience ? listContent("all", undefined) : null]);
  const all = everything ?? (view === "all" ? list : await listContent("all", undefined));
  const office = list.canPublish;
  // Titles are not about clients, so the search can live in the address.
  const q = raw.q?.trim().slice(0, 80) ?? "";
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = terms.length ? list.items.filter((r) => terms.every((w) => r.title.toLowerCase().includes(w))) : list.items;

  const href = (v: ContentView, a: ContentAudience | undefined) => {
    const q = new URLSearchParams(Object.entries({ view: v === "all" ? undefined : v, audience: a }).filter(([, x]) => x) as [string, string][]).toString();
    return `/library${q ? `?${q}` : ""}`;
  };
  const views = CONTENT_VIEWS.filter((v) => office || v !== "draft");
  const audiences: ContentAudience[] = ["consultant", "bcba", "crisis", "family", "facility", "public"];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="News and library"
        description={
          office
            ? "Announcements and reference articles for staff, families, facilities and the public website. Each person sees only what is addressed to them."
            : "Announcements and reference articles from the office. Some ask you to confirm you have read them."
        }
        actions={
          office ? (
            <Link href="/library/new" className="btn btn-primary">
              <Plus aria-hidden />
              New item
            </Link>
          ) : undefined
        }
      />

      <form role="search" action="/library" className="relative w-full sm:w-72">
        {view !== "all" && <input type="hidden" name="view" value={view} />}
        {audience && <input type="hidden" name="audience" value={audience} />}
        <label htmlFor="library-q" className="sr-only">Search articles</label>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secondary" />
        <Input id="library-q" name="q" type="search" defaultValue={q} placeholder="Search articles" className="w-full pl-9" enterKeyHint="search" />
      </form>

      <StatusTabs label="Kind of item" tabs={views.map((v) => ({ label: words.contentView[v], href: href(v, audience), count: list.counts[v], current: v === view }))} />

      {office && (
        <FilterPills
          label="Who sees it"
          pills={[
            { label: "All audiences", href: href(view, undefined), count: all.counts.all, current: !audience },
            ...audiences.map((a) => ({ label: words.contentAudience[a], href: href(view, a), count: all.items.filter((i) => i.audience.includes(a)).length, current: a === audience })),
          ]}
        />
      )}

      <Card className="@container">
        {shown.length ? (
          <Table hover stack="md">
            <caption className="sr-only">News and library items</caption>
            <thead>
              <tr>
                <th scope="col">Title</th>
                {office && <th scope="col">Who sees it</th>}
                <th scope="col">Status</th>
                <th scope="col" className="text-end">Published</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <span className="flex items-center gap-1.5">
                        {r.pinned && <Pin aria-label="Pinned" className="size-4 shrink-0 text-primary" />}
                        <Link href={`/library/${r.id}`} className={`link link-hover ${r.unread || r.updated ? "font-bold" : "font-semibold"}`}>
                          {r.title}
                        </Link>
                      </span>
                      <span className="text-sm text-secondary">{kindLine(r)}</span>
                    </span>
                  </th>
                  {office && (
                    <td data-label="Who sees it" className="text-sm">
                      {audienceLine(r.audience, r.regions)}
                    </td>
                  )}
                  <td data-label="Status">{office ? officeState(r) : readerState(r)}</td>
                  <td data-label="Published" className="text-end tabular-nums whitespace-nowrap">
                    {r.publishAt && r.status !== "scheduled" ? formatShortDay(r.publishAt.day) : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <EmptyState
              icon={<Newspaper aria-hidden />}
              title={q ? "No item with that title" : view === "draft" ? "No drafts" : "Nothing here yet"}
              description={
                q
                  ? "Try fewer words, or clear the search."
                  : office
                  ? "Write an announcement with an end date, or a library article that stays. Choose who sees it before you publish."
                  : "When the office publishes an announcement or an article for you, it shows here and on Today."
              }
            />
          </CardBody>
        )}
      </Card>
      {office && (
        <p className="text-sm text-secondary">
          Staff see only what is addressed to their role and region. Families and facility staff read their items in the portal. Public website items show on the agency&apos;s Resources page.
        </p>
      )}
    </div>
  );
}
