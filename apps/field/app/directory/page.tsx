import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { listSize, listSort, sortRows, type Directory } from "@tendline/contracts";
import { Contact } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexFilters, IndexViews } from "@/components/list-parts";
import { listHref } from "@/lib/index-list";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { PeopleList } from "./people-list";

const SORTS = ["name", "region"] as const; // slop-ok: the columns of this one table
const START = "name";

export async function generateMetadata() {
  return { title: (await getWords()).t.people.directory.title };
}

/**
 * STAFF-07: every active colleague, with their work phone and email. No address, pay or credentials.
 * D-131, D-159: the search bar (Region is its filter), then the list, a page at a time. No tiles: a count of
 * colleagues asks nothing of anyone.
 * ?person=<id>, from the search palette: it goes to the page of the list that person is on, with their row lit.
 */
export default async function DirectoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const [{ items, regions }, { t, f }] = await Promise.all([read<Directory>("/directory"), getWords()]);
  const w = t.people.directory;
  const region = regions.find((r) => r === raw.region) ?? null;
  const shown = sortRows(region ? items.filter((p) => p.region === region) : items, listSort(raw.sort, SORTS, START), { name: (p) => p.name, region: (p) => p.region });
  if (raw.person) {
    const at = shown.findIndex((p) => p.id === raw.person);
    const page = Math.floor(at / listSize(raw.size)) + 1;
    redirect(at < 0 ? "/directory" : listHref("/directory", {}, { lit: raw.person, page: page > 1 ? String(page) : undefined }));
  }
  const cards = raw.view === "cards";
  const now = { region: region ?? undefined, sort: raw.sort, size: raw.size, view: cards ? "cards" : undefined, page: raw.page };
  const columns: Record<(typeof SORTS)[number], SortColumn> = { name: { key: "name", label: w.name, holds: "text" }, region: { key: "region", label: w.region, holds: "text" } };
  return (
    <ListSearch>
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede>{`${w.lede} ${w.count(shown.length)}.`}</PageLede>
        {items.length ? (
          <IndexList
            cards={cards}
            toolbar={
              <IndexFilters
                filters={regions.length > 1 ? [{ key: "region", label: w.region, icon: "place", options: [{ value: "", label: w.allRegions, count: items.length }, ...regions.map((r) => ({ value: r, label: r, count: items.filter((p) => p.region === r).length }))] }] : []}
                sorts={{ columns: Object.values(columns), start: START }}
              >
                <IndexViews cards={cards} tableHref={listHref("/directory", now, { view: undefined })} cardsHref={listHref("/directory", now, { view: "cards" })} />
              </IndexFilters>
            }
          >
            <PeopleList
              people={shown.map((p) => ({ ...p, shownPhone: p.phone ? f.phone(p.phone) : null }))}
              columns={columns}
              start={START}
              cards={cards}
              clearHref={region ? listHref("/directory", now, { region: undefined, page: undefined }) : null}
              lit={raw.lit ?? null}
            />
          </IndexList>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<Contact aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          </Card>
        )}
      </main>
    </ListSearch>
  );
}
