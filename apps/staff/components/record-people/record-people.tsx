// D-161: the individuals inside a Regional Center's or a staff member's record: the first three on its first tab, and
// everyone on a tab of their own.
import { cache } from "react";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { CLIENT_LIST_STATUSES, CLIENT_SORT_START, listSize, type ClientList, type ClientListScope } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { Users } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { listClients } from "@/app/individuals/data";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { ONE_PAGE, SHORT_ROWS, type Asked } from "@/components/record-lists/record-lists";
import { RecordSection } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { peopleColumns } from "./columns";
import { FoundPeople } from "./found";
import { RecordPeopleTable, type PeopleOf } from "./people-table";

/** Whose people: a center's active ones first (its number everywhere), or everyone a staff member works on. */
interface Scope {
  of: PeopleOf;
  id: string;
}
const START = { center: "active", staff: "all" } as const satisfies Record<PeopleOf, (typeof CLIENT_LIST_STATUSES)[number]>;
const only = ({ of, id }: Scope): ClientListScope & { rc?: string } => (of === "center" ? { rc: id } : { staff: id });

/** Who is seen next comes first. Asked once a page: the first tab and the tab's number read the same list. */
const next = cache((of: PeopleOf, id: string): Promise<ClientList> => listClients({ ...only({ of, id }), status: START[of], sort: "visit", size: String(ONE_PAGE) }));
export const recentPeople = (scope: Scope) => next(scope.of, scope.id);

async function None() {
  const w = (await getWords()).t.office.records.people;
  return (
    <Card>
      <CardBody>
        <EmptyState size="sm" icon={<Users aria-hidden />} title={w.none} description={w.noneText} />
      </CardBody>
    </Card>
  );
}

export async function RecentPeople({ scope, allHref, action }: { scope: Scope; allHref: string; action?: React.ReactNode }) {
  const [list, { lang, t }] = await Promise.all([recentPeople(scope), getWords()]);
  return (
    <RecordSection id="individuals" title={t.office.records.tab.individuals} action={action} all={list.total ? { href: allHref, label: listPageWords(lang).record.seeAll(list.total) } : null} card={false}>
      {list.items.length ? <RecordPeopleTable short of={scope.of} items={list.items.slice(0, SHORT_ROWS)} today={list.today} /> : <None />}
    </RecordSection>
  );
}

export async function RecordPeople({ scope, asked }: { scope: Scope; asked: Asked }) {
  const start = START[scope.of];
  const filters = {
    ...only(scope),
    status: CLIENT_LIST_STATUSES.find((s) => s === asked.status) ?? start,
    sort: asked.sort,
    size: String(listSize(asked.size)),
    page: asked.page,
  };
  const [list, { t, terms }] = await Promise.all([listClients(filters), getWords()]);
  const w = t.clients.list;
  const columns = peopleColumns(t);
  const sorts = [columns.name, ...(scope.of === "center" ? [columns.used] : []), columns.visit, columns.ending];
  return (
    <ListSearch>
      <IndexList
        toolbar={
          list.counts.all > ONE_PAGE ? (
            <IndexFilters
              find="find"
              filters={[{ key: "status", label: w.statusTabs, icon: "status", start, options: CLIENT_LIST_STATUSES.map((s) => ({ value: s, label: s === "all" ? w.all : terms.clientStatus[s], count: list.counts[s] })) }]}
              sorts={{ columns: sorts, start: CLIENT_SORT_START }}
            />
          ) : undefined
        }
      >
        <FoundPeople of={scope.of} filters={filters}>
          {list.items.length ? (
            <>
              <RecordPeopleTable of={scope.of} items={list.items} today={list.today} />
              <ListFoot page={list.page} total={list.total} />
            </>
          ) : (
            <None />
          )}
        </FoundPeople>
      </IndexList>
    </ListSearch>
  );
}
