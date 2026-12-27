import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { listSort, PARTNER_PERSON_SORTS, PARTNER_PERSON_SORT_START, sortRows } from "@tendline/contracts";
import { Users } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getPartner } from "../../../data";
import { personColumns, PeopleTable } from "../../../record-tables";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.individuals };
}

/** CLIENT-01, D-161: everyone who belongs at this place, with who works with them and their visits. */
export default async function PartnerPeoplePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can, { t }] = await Promise.all([params, searchParams, rights(), getWords()]);
  const one = await getPartner(id);
  if (!one) notFound();
  const w = t.office.partners;
  const columns = personColumns(t);
  const at = (x: { day: string; time: string } | null) => (x ? `${x.day} ${x.time}` : null);
  const rows = sortRows(one.individuals, listSort(asked.sort, PARTNER_PERSON_SORTS, PARTNER_PERSON_SORT_START), {
    name: (x) => `${x.firstName} ${x.lastName}`,
    consultant: (x) => x.consultants[0],
    last: (x) => x.lastVisit,
    next: (x) => at(x.nextVisit),
  });
  const empty = (title: string, text: string) => (
    <Card>
      <CardBody>
        <EmptyState size="sm" icon={<Users aria-hidden />} title={title} description={text} />
      </CardBody>
    </Card>
  );
  return (
    <ListSearch>
      <IndexList
        toolbar={
          rows.length > ONE_PAGE ? (
            <IndexFilters filters={[]} find="find" sorts={{ columns: can.see.visits ? Object.values(columns) : [columns.name, columns.consultant], start: PARTNER_PERSON_SORT_START }} />
          ) : undefined
        }
      >
        {rows.length ? (
          <ListRows rows={rows.map((x) => ({ id: x.id, text: [x.firstName, x.lastName, x.uci, ...x.consultants].filter(Boolean).join(" ") }))} empty={empty(t.clients.list.noMatch, t.office.records.partner.noMatchText)}>
            <PeopleTable items={rows} visits={can.see.visits} />
          </ListRows>
        ) : (
          empty(w.noIndividuals, w.noIndividualsText)
        )}
      </IndexList>
    </ListSearch>
  );
}
