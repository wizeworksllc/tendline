import type { Metadata } from "next";
import { Card, CardBody, Collapse, CollapseContent, CollapseTitle, EmptyState } from "@wizeworks/silicaui-react";
import { CREDENTIAL_SORTS, CREDENTIAL_SORT_START, listSort, sortRows } from "@tendline/contracts";
import { ShieldCheck } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { TabLede } from "@/components/tab-lede";
import { getWords } from "@/lib/lang";
import { credentialRows } from "../../../credentials";
import { listCredentialTypes } from "../../../data";
import { CredentialDialog } from "../../../dialogs";
import { credentialColumns, CredentialsTable, ReplacedTable } from "../../../record-tables";
import { staffFrame } from "../../frame";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.credentials };
}

/** STAFF-02, D-161: what this person has and must have, what needs work first; then the ones a newer one replaced. */
export default async function StaffCredentialsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, types, { t }] = await Promise.all([params, searchParams, listCredentialTypes(), getWords()]);
  const { person, can } = await staffFrame(id);
  const w = t.office.records.staff;
  const m = t.visits.member;
  const all = credentialRows(person);
  // Unsorted, what is missing or has ended is on top.
  const rows = asked.sort ? sortRows(all, listSort(asked.sort, CREDENTIAL_SORTS, CREDENTIAL_SORT_START), { name: (r) => r.type.name, number: (r) => r.credential?.number, ends: (r) => r.credential?.expiresOn }) : all;
  const problems = person.required.filter((r) => r.state !== "current").length;
  const replaced = person.history.filter((c) => !c.latest);
  const empty = (title: string, text: string) => (
    <Card>
      <CardBody>
        <EmptyState size="sm" icon={<ShieldCheck aria-hidden />} title={title} description={text} />
      </CardBody>
    </Card>
  );
  return (
    <ListSearch>
      <div className="flex flex-col gap-page">
        <TabLede text={!person.active ? m.inactiveNote : !person.required.length ? m.noneRequired : problems ? m.needAttention(problems, person.required.length) : m.allCurrent(person.required.length)}>
          {can.staff && person.active && types.length > 0 && <CredentialDialog person={person} types={types} label={t.visits.staff.addCredential} />}
        </TabLede>
        <IndexList toolbar={rows.length > ONE_PAGE ? <IndexFilters filters={[]} find="findFilter" sorts={{ columns: Object.values(credentialColumns(t)), start: CREDENTIAL_SORT_START }} /> : undefined}>
          {rows.length ? (
            <ListRows rows={rows.map((r) => ({ id: r.id, text: `${r.type.name} ${r.credential?.number ?? ""}` }))} empty={empty(w.noMatch, w.noMatchText)}>
              <CredentialsTable person={person} items={rows} types={types} edit={can.staff} />
            </ListRows>
          ) : (
            empty(w.noCredentials, w.noCredentialsText)
          )}
        </IndexList>
        {replaced.length > 0 && (
          <Collapse ghost>
            <CollapseTitle>{m.earlier(replaced.length)}</CollapseTitle>
            <CollapseContent>
              <ReplacedTable items={replaced} />
            </CollapseContent>
          </Collapse>
        )}
      </div>
    </ListSearch>
  );
}
