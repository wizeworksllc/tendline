import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { MY_CLIENT_LIST_QUERY, MY_CLIENT_SHOWS } from "@tendline/contracts";
import { Users } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { AppBar, PAGE } from "@/components/app-bar";
import { IndexNumber, IndexViews } from "@/components/index-parts";
import { clientRows, showCounts, showOf } from "@/lib/client-list";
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
 * D-131, the index page standard: the title, the number strip (each number sets the Show filter), the
 * toolbar (Show, then sort in the Filters panel, the search and the Table/Cards switch), the list, the pager.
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
  // F13: every next visit names its day, day first: "Today, 10:30 AM", "Tomorrow, 9:00 AM", "Thu, Dec 17, 8:45 AM".
  const rows = clientRows(items, show, raw.sort).map((c) => ({ ...c, next: c.nextVisit ? f.label(f.dayTime(c.nextVisit, today)) : null }));
  return (
    <>
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>
        {items.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState icon={<Users aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          </Card>
        ) : (
          <>
            <StatStrip label={w.numbers}>
              {[
                { key: "all", title: w.all, count: items.length, current: !show },
                ...MY_CLIENT_SHOWS.map((s) => ({ key: s, title: w.shows[s], count: counts[s], current: show === s })),
              ].map((n) => (
                <IndexNumber key={n.key} href={href({ show: n.key === "all" ? undefined : n.key })} title={n.title} count={n.count} current={n.current} />
              ))}
            </StatStrip>
            <ClientList
              clients={rows}
              shows={[{ value: "", label: w.all, count: items.length }, ...MY_CLIENT_SHOWS.map((s) => ({ value: s, label: w.shows[s], count: counts[s] }))]}
              cards={cards}
              clearHref={show ? href({ show: undefined }) : null}
              view={<IndexViews cards={cards} tableHref={href({ view: undefined, page: now.page })} cardsHref={href({ view: "cards", page: now.page })} words={t.index} />}
            />
          </>
        )}
      </main>
    </>
  );
}
