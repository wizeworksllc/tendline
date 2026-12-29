// VISIT-18 (D-91), D-161: the frame and the tabs a Regional Center and a community partner share in this app.
import type { ReactNode } from "react";
import { MY_PLACE_TABS, type MyPartner, type PlaceClients } from "@tendline/contracts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexList } from "@tendline/ui/index-parts";
import { listPageWords } from "@tendline/i18n";
import { Users } from "@tendline/ui/icons";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { PageTabs } from "@/components/page-tabs";
import { PersonAvatar } from "@/components/person-avatar";
import { OthersHere } from "@/components/place-parts";
import { PLACE_CLIENT_START, placeClientColumns, placeClientRows, PlacePeople } from "@/components/place-people";
import { recentLogs, recentNotes, type RecordScope } from "@/components/record-lists/data";
import { NoRows, ONE_PAGE, RecentLogs, RecentNotes, SHORT_ROWS, type Asked } from "@/components/record-lists/record-lists";
import { RecordHeader, RecordPage, RecordSection } from "@/components/record-parts";
import type { Words } from "@/components/today/next-card";
import { clientName } from "@/lib/format";

/** Which place, and where its pages are. */
export interface PlaceScope {
  scope: RecordScope;
  base: string;
}
export const centerAt = (id: string): PlaceScope => ({ scope: { of: "center", id }, base: `/regional-centers/${id}` });
export const partnerAt = (id: string): PlaceScope => ({ scope: { of: "facility", id }, base: `/community-partners/${id}` });
/** A customer billed directly with no place of its own: nobody is there, so it has no tabs. */
export const hasLists = (p: Pick<MyPartner, "type">) => p.type !== null;

/** The way back, who it is, and the tabs with how many rows each lists. people null: a customer with no lists. */
export async function PlaceFrame({ at, name, list, facts, actions, people, words: { t }, children }: { at: PlaceScope; name: string; list: { label: string; href: string }; facts?: string | undefined; actions?: ReactNode; people: PlaceClients | null; words: Words; children: ReactNode }) {
  const w = t.places;
  const [logs, notes] = people ? await Promise.all([recentLogs(at.scope), recentNotes(at.scope)]) : [null, null];
  const count = { overview: undefined, individuals: people?.mine.length, "service-logs": logs?.counts.all, notes: notes?.total };
  const tabs = MY_PLACE_TABS.filter((tab) => tab !== "notes" || notes).map((tab) => ({ key: tab, label: w.tab[tab], href: tab === "overview" ? at.base : `${at.base}/${tab}`, count: count[tab] }));
  return (
    <RecordPage titleId="place-name" crumbs={[list, { label: name }]}>
      <RecordHeader titleId="place-name" title={name} photo={<PersonAvatar name={name} size="lg" shape="rounded" label={false} />} facts={facts} actions={actions} />
      {people && <PageTabs label={w.tabs} tabs={tabs} />}
      {children}
    </RecordPage>
  );
}

/** Overview's lists: the reader's individuals here, their own service logs, the team's notes. */
export function PlaceLists({ at, people, words }: { at: PlaceScope; people: PlaceClients; words: Words }) {
  const w = words.t.places;
  const n = people.mine.length;
  return (
    <>
      <RecordSection id="individuals" title={w.mine} all={n ? { href: `${at.base}/individuals`, label: listPageWords(words.lang).record.seeAll(n) } : null} card={false}>
        {n ? <PlacePeople short rows={placeClientRows(people.mine, undefined).slice(0, SHORT_ROWS)} words={words} /> : <NoRows icon={<Users aria-hidden />} title={w.noMine} />}
      </RecordSection>
      <RecentLogs scope={at.scope} allHref={`${at.base}/service-logs`} />
      <RecentNotes scope={at.scope} allHref={`${at.base}/notes`} />
    </>
  );
}

/** The Individuals tab: the reader's own, each opening their page, then everyone else by initials. */
export function PlacePeopleTab({ people, asked, words }: { people: PlaceClients; asked: Asked; words: Words }) {
  const w = words.t.places;
  const rows = placeClientRows(people.mine, asked.sort);
  return (
    <>
      {rows.length ? (
        <ListSearch>
          <IndexList toolbar={rows.length > ONE_PAGE ? <IndexFilters filters={[]} find="find" sorts={{ columns: Object.values(placeClientColumns(words)), start: PLACE_CLIENT_START }} /> : undefined}>
            <ListRows rows={rows.map((c) => ({ id: c.id, text: clientName(c) }))} empty={<NoRows icon={<Users aria-hidden />} title={w.noPerson} />}>
              <PlacePeople rows={rows} words={words} />
            </ListRows>
          </IndexList>
        </ListSearch>
      ) : (
        <NoRows icon={<Users aria-hidden />} title={w.noMine} />
      )}
      <OthersHere clients={people} words={words} />
    </>
  );
}
