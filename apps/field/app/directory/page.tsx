import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import type { Directory } from "@tendline/contracts";
import { Contact } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { IndexViews } from "@/components/index-parts";
import { listHref } from "@/lib/index-list";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { PeopleList } from "./people-list";

export async function generateMetadata() {
  return { title: (await getWords()).t.people.directory.title };
}

/**
 * STAFF-07: every active colleague, with their work phone and email. No address, pay or credentials.
 * D-131: the toolbar (Region, the search and the Table/Cards switch), then the list. No number strip: a count
 * of colleagues asks nothing of anyone. No pager either: everyone stays on one page, so the search palette's
 * link opens a colleague at their own row (#p-<id>).
 */
export default async function DirectoryPage({ searchParams }: { searchParams: Promise<{ region?: string; view?: string }> }) {
  const raw = await searchParams;
  const [{ items, regions }, { t, f }] = await Promise.all([read<Directory>("/directory"), getWords()]);
  const w = t.people.directory;
  const region = regions.find((r) => r === raw.region) ?? null;
  const shown = region ? items.filter((p) => p.region === region) : items;
  const cards = raw.view === "cards";
  const now = { region: region ?? undefined, view: cards ? "cards" : undefined };
  return (
    <>
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{`${w.lede} ${w.count(shown.length)}.`}</p>
        {items.length ? (
          <PeopleList
            people={shown.map((p) => ({ ...p, shownPhone: p.phone ? f.phone(p.phone) : null }))}
            regions={regions.length > 1 ? [{ value: "", label: w.allRegions, count: items.length }, ...regions.map((r) => ({ value: r, label: r, count: items.filter((p) => p.region === r).length }))] : []}
            cards={cards}
            clearHref={region ? listHref("/directory", now, { region: undefined }) : null}
            view={<IndexViews cards={cards} tableHref={listHref("/directory", now, { view: undefined })} cardsHref={listHref("/directory", now, { view: "cards" })} words={t.index} />}
          />
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<Contact aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
