import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { listSort, sortRows, STAFF_DOCUMENT_SORTS, STAFF_DOCUMENT_SORT_START } from "@tendline/contracts";
import { FileText } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { TabLede } from "@/components/tab-lede";
import { getWords } from "@/lib/lang";
import { StaffUploadDialog } from "../../../people-controls";
import { documentColumns, DocumentsTable } from "../../../record-tables";
import { staffFrame } from "../../frame";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.documents };
}

/** STAFF-05, D-161: the files on this person's record. The office alone; the person sees theirs in Settings. */
export default async function StaffDocumentsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, { t, terms }] = await Promise.all([params, searchParams, getWords()]);
  const { person, documents } = await staffFrame(id);
  if (!documents) notFound();
  const w = t.people.documents;
  const r = t.office.records.staff;
  const rows = sortRows(documents.items, listSort(asked.sort, STAFF_DOCUMENT_SORTS, STAFF_DOCUMENT_SORT_START), { name: (d) => d.title, added: (d) => d.uploadedOn, by: (d) => d.uploadedBy?.name });
  const empty = (title: string, text: string) => (
    <Card>
      <CardBody>
        <EmptyState size="sm" icon={<FileText aria-hidden />} title={title} description={text} />
      </CardBody>
    </Card>
  );
  return (
    <ListSearch>
      <div className="flex flex-col gap-page">
        <TabLede text={w.lede(person.name)}><StaffUploadDialog staffId={person.id} name={person.name} /></TabLede>
        <IndexList toolbar={rows.length > ONE_PAGE ? <IndexFilters filters={[]} find="findFilter" sorts={{ columns: Object.values(documentColumns(t)), start: STAFF_DOCUMENT_SORT_START }} /> : undefined}>
          {rows.length ? (
            <ListRows rows={rows.map((d) => ({ id: d.id, text: `${d.title} ${terms.staffDocumentKind[d.kind]} ${d.fileName}` }))} empty={empty(r.noMatch, r.noMatchText)}>
              <DocumentsTable items={rows} />
            </ListRows>
          ) : (
            empty(w.none, w.noneOffice)
          )}
        </IndexList>
      </div>
    </ListSearch>
  );
}
