import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { listSort, sortRows, type Directory, type DirectoryPerson } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";
import { Contact } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { Muted } from "@/components/definitions";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import { IndexFilters, IndexViews, ListRows, SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { DirectoryCards, searchText, telHref } from "./directory-cards";

const SORTS = ["name", "region"] as const; // slop-ok: the columns of this one table
type DirectorySort = (typeof SORTS)[number];
const SORT_START = "name";
function columnsOf(t: StaffWords): Record<DirectorySort, SortColumn<DirectorySort>> {
  const w = t.people.directory;
  return { name: { key: "name", label: w.name, holds: "text" }, region: { key: "region", label: w.region, holds: "text" } };
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.people.directory.title };
}

/**
 * STAFF-07: every active colleague, with their work phone and email. No address, pay or credentials.
 * D-131, D-159, the index page standard: the header, the search bar (Region is its filter), then the list. The search runs in the browser over the list the page loaded, so no name goes in the address.
 */
export default async function DirectoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const region = raw.region?.trim() || undefined;
  const cards = raw.view === "cards";
  const [res, { t }] = await Promise.all([api(`/directory${region ? `?${new URLSearchParams({ region })}` : ""}`), getWords()]);
  if (!res.ok) throw new Error(`GET /directory failed with ${res.status}`);
  const { items, regions } = (await res.json()) as Directory;
  const people = sortRows(items, listSort(raw.sort, SORTS, SORT_START), { name: (p) => p.name, region: (p) => p.region });
  const w = t.people.directory;
  const href = (view?: string) => {
    const p = new URLSearchParams(Object.entries({ region, sort: raw.sort, size: raw.size, page: raw.page, view }).filter(([, v]) => v) as [string, string][]);
    return `/directory${p.size ? `?${p}` : ""}`;
  };
  // Clear filters keeps the view (D-131).
  const none = (filtered: boolean) => (
    <Card>
      <CardBody>
        <EmptyState
          icon={<Contact aria-hidden />}
          title={w.none}
          description={w.noneText}
          actions={filtered ? <Link href={cards ? "/directory?view=cards" : "/directory"} className="btn btn-sm">{w.clear}</Link> : undefined}
        />
      </CardBody>
    </Card>
  );

  return (
    <ListSearch>
      <div className="flex flex-col gap-page">
        <PageHeader title={w.title} description={`${w.lede} ${w.count(items.length)}.`} />
        <IndexList
          cards={cards}
          toolbar={
            <IndexFilters
              filters={regions.length > 1 ? [{ key: "region", label: w.region, icon: "place", options: [{ value: "", label: w.allRegions }, ...regions.map((r) => ({ value: r, label: r }))] }] : []}
              sorts={{ columns: Object.values(columnsOf(t)), start: SORT_START }}
            >
              <IndexViews cards={cards} tableHref={href()} cardsHref={href("cards")} />
            </IndexFilters>
          }
        >
          {items.length === 0 ? (
            none(Boolean(region))
          ) : (
            <ListRows rows={people.map((p) => ({ id: p.id, text: searchText(p) }))} empty={none(false)}>
              {cards ? <DirectoryCards people={people} /> : <DirectoryTable people={people} />}
            </ListRows>
          )}
        </IndexList>
      </div>
    </ListSearch>
  );
}

/** One row a colleague: photo or initials, name and title, region, work phone and email (tap to call or write). */
async function DirectoryTable({ people }: { people: DirectoryPerson[] }) {
  const { t } = await getWords();
  const w = t.people.directory;
  return (
    <div className="@container">
      <Card>
        <Table size="sm" stack="xl">
          <thead>
            <tr>
              <SortHead column={columnsOf(t).name} start={SORT_START} />
              <SortHead column={columnsOf(t).region} start={SORT_START} />
              <th scope="col">{w.phone}</th>
              <th scope="col">{w.email}</th>
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <RowShown key={p.id} id={p.id}>
                <tr>
                  <th scope="row" className="font-normal">
                    <span className="flex min-w-0 items-center gap-3">
                      <PersonAvatar name={p.name} photoId={p.photoId} size="sm" label={false} className="flex-none" />
                      <span className="flex min-w-0 flex-col">
                        <span className="font-semibold">{p.name}</span>
                        <span className="text-secondary">{p.title}</span>
                      </span>
                    </span>
                  </th>
                  <td data-label={w.region}>{p.region ?? <Muted>{w.notSet}</Muted>}</td>
                  <td data-label={w.phone} className="whitespace-nowrap">
                    {p.phone ? (
                      <a href={telHref(p.phone)} className="link link-primary">{p.phone}</a>
                    ) : (
                      <Muted>{w.notSet}</Muted>
                    )}
                  </td>
                  <td data-label={w.email}>
                    <a href={`mailto:${p.email}`} className="link link-primary break-all">{p.email}</a>
                  </td>
                </tr>
              </RowShown>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
