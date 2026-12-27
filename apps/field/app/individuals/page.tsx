import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { MY_CLIENT_LIST_QUERY, MY_CLIENT_SHOWS } from "@tendline/contracts";
import { Users } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexFilters, IndexViews, ListTiles } from "@/components/list-parts";
import { AddLogLink } from "@/components/service-logs/add-log-link";
import { CLIENT_START, clientColumns, clientRows, showCounts, showOf } from "@/lib/client-list";
import { dayAndTime } from "@/lib/format";
import { listHref } from "@/lib/index-list";
import { getWords } from "@/lib/lang";
import { myClients } from "./data";
import { ClientList } from "./client-list";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.clients.title };
}

/**
 * VISIT-15: the people this consultant works with, to open their address, contacts and plan.
 * D-131, D-159, the index page standard: the title, the search bar, the tiles (each sets the Show filter), then the
 * list and its foot.
 */
export default async function ClientsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const [{ items, today }, { t, f }] = await Promise.all([myClients(), getWords()]);
  const w = t.clients;
  const now = Object.fromEntries(MY_CLIENT_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const show = showOf(raw.show);
  const counts = showCounts(items);
  const cards = raw.view === "cards";
  const href = (changes: Record<string, string | undefined>) => listHref("/individuals", now, { page: undefined, ...changes });
  // F13: every next visit names its day, day first: "Today", "Tomorrow", "Thu, Dec 17", then the time.
  const rows = clientRows(items, show, raw.sort).map((c) => ({ ...c, next: c.nextVisit && dayAndTime(c.nextVisit, today, f) }));
  return (
    <ListSearch>
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede actions={items.length > 0 && <AddLogLink label={t.serviceLogs.add} />}>{w.lede}</PageLede>
        {items.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState icon={<Users aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          </Card>
        ) : (
          <IndexList
            cards={cards}
            toolbar={
              <IndexFilters
                filters={[{ key: "show", label: w.show, icon: "show", options: [{ value: "", label: w.all, count: items.length }, ...MY_CLIENT_SHOWS.map((s) => ({ value: s, label: w.shows[s], count: counts[s] }))] }]}
                sorts={{ columns: Object.values(clientColumns(t)), start: CLIENT_START }}
              >
                <IndexViews cards={cards} tableHref={href({ view: undefined, page: now.page })} cardsHref={href({ view: "cards", page: now.page })} />
              </IndexFilters>
            }
            numbers={
              <ListTiles
                label={w.numbers}
                tiles={[
                  { key: "all", label: w.numbers, value: items.length, sub: w.tileText.all, tone: "main", href: href({ show: undefined }), on: !show },
                  { key: "no_visit", label: w.shows.no_visit, short: w.tileShort.no_visit, value: counts.no_visit, ...(counts.no_visit ? { sub: w.tileText.no_visit } : {}), tone: "short", href: href({ show: "no_visit" }), on: show === "no_visit" },
                  { key: "no_plan", label: w.shows.no_plan, short: w.tileShort.no_plan, value: counts.no_plan, ...(counts.no_plan ? { sub: w.tileText.no_plan } : {}), tone: "over", href: href({ show: "no_plan" }), on: show === "no_plan" },
                ]}
              />
            }
          >
            <ClientList clients={rows} cards={cards} clearHref={show ? href({ show: undefined }) : null} />
          </IndexList>
        )}
      </main>
    </ListSearch>
  );
}
