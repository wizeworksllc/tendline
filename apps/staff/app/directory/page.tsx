import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { Directory, DirectoryPerson } from "@tendline/contracts";
import { Contact } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { Muted } from "@/components/definitions";
import { IndexList, IndexViews } from "@/components/index-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { RowMatch, RowResults, RowSearchProvider } from "@/components/row-search";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { DirectoryCards, searchText, telHref } from "./directory-cards";
import { DirectoryToolbar } from "./filters";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.people.directory.title };
}

/**
 * STAFF-07: every active colleague, with their work phone and email. No address, pay or credentials.
 * D-131, the index page standard: the header, the toolbar (Region, the search, the Table/Cards switch), then
 * the list. The search runs in the browser over the list the page loaded, so no name goes in the address.
 */
export default async function DirectoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const region = raw.region?.trim() || undefined;
  const cards = raw.view === "cards";
  const [res, { t }] = await Promise.all([api(`/directory${region ? `?${new URLSearchParams({ region })}` : ""}`), getWords()]);
  if (!res.ok) throw new Error(`GET /directory failed with ${res.status}`);
  const { items, regions } = (await res.json()) as Directory;
  const w = t.people.directory;
  const href = (view?: string) => {
    const p = new URLSearchParams(Object.entries({ region, view }).filter(([, v]) => v) as [string, string][]);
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
    <RowSearchProvider>
      <div className="flex flex-col gap-page">
        <PageHeader title={w.title} description={`${w.lede} ${w.count(items.length)}.`} />
        {/* D-143: the toolbar is the top of the list's card; in Cards view, a card of its own. */}
        <IndexList cards={cards} toolbar={<DirectoryToolbar regions={regions} view={<IndexViews cards={cards} tableHref={href()} cardsHref={href("cards")} words={t.shared.index} />} />}>
          {items.length === 0 ? (
            none(Boolean(region))
          ) : (
            <RowResults texts={items.map(searchText)} empty={none(false)}>
              {cards ? <DirectoryCards people={items} /> : <DirectoryTable people={items} />}
            </RowResults>
          )}
        </IndexList>
      </div>
    </RowSearchProvider>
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
              <th scope="col">{w.name}</th>
              <th scope="col">{w.region}</th>
              <th scope="col">{w.phone}</th>
              <th scope="col">{w.email}</th>
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <RowMatch key={p.id} text={searchText(p)}>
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
              </RowMatch>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
