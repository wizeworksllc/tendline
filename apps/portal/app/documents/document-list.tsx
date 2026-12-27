"use client";

import { Fragment, type ReactNode } from "react";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { portalWords, type Lang } from "@tendline/i18n";
import { FileText, Search } from "@tendline/ui/icons";
import type { IndexFilter } from "@tendline/ui/index-filters";
import { IndexList } from "@tendline/ui/index-parts";
import { RowShown, rowMatches, useListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows, SortHead } from "@/components/list-parts";
import { DOCUMENT_SORT_START, documentColumns, type DocumentSort } from "./sorts";

/** One document, drawn on the server as a phone row and a table row. text: the words the search reads. */
export type DocumentListRow = { key: string; text: string; row: ReactNode; line: ReactNode };

/**
 * PORTAL-02, D-159: the documents, with the search bar over each title and who it is for. The typed words stay in the
 * page, never in the address, because a name may be in them. The bar also finds the news and guides below (`ShelfGroups`).
 * none: nothing has been shared with this person yet. A phone or tablet gets one list; a computer gets a table.
 */
export function DocumentList({ rows, none, filters, many, lang }: { rows: DocumentListRow[]; none: boolean; filters: IndexFilter[]; many: boolean; lang: Lang }) {
  const t = portalWords(lang);
  const columns = documentColumns(t);
  const head = (key: DocumentSort) => <SortHead column={columns[key]} start={DOCUMENT_SORT_START} />;
  return (
      <IndexList toolbar={<IndexFilters find="findTitle" filters={filters} sorts={{ columns: Object.values(columns).filter((c) => many || c.key !== "client"), start: DOCUMENT_SORT_START }} />}>
        <ListRows
          rows={rows.map((r) => ({ id: r.key, text: r.text }))}
          empty={
            <Card>
              <CardBody>
                {none ? <EmptyState icon={<FileText aria-hidden />} title={t.documents} description={t.noDocuments} /> : <EmptyState size="sm" icon={<Search aria-hidden />} title={t.noDocumentMatch} description={t.noMatchesText} />}
              </CardBody>
            </Card>
          }
        >
          {/* A phone or tablet: one list, each row the width of the screen. */}
          <Card className="lg:hidden">
            <CardBody className="py-1">
              <ul className="flex flex-col">
                {rows.map((r) => (
                  <RowShown key={r.key} id={r.key}>
                    <li className="border-t border-base-300 first:border-t-0">{r.row}</li>
                  </RowShown>
                ))}
              </ul>
            </CardBody>
          </Card>
          {/* A computer: a table with room for each detail. */}
          <Card className="hidden lg:flex">
            <Table size="sm">
              <caption className="sr-only">{t.documents}</caption>
              <thead>
                <tr>
                  {head("title")}
                  {many && head("client")}
                  {head("date")}
                  {head("status")}
                  <th scope="col">
                    <span className="sr-only">{t.opensFile}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <RowShown key={r.key} id={r.key}>{r.line}</RowShown>
                ))}
              </tbody>
            </Table>
          </Card>
        </ListRows>
      </IndexList>
  );
}

/** Columns never outnumber the items: one item takes the full width, two never leave a third column empty. */
const COLUMNS: Record<number, string> = { 1: "", 2: "@3xl:grid-cols-2", 3: "@3xl:grid-cols-2 @4xl:grid-cols-3" };

export type ShelfGroup = { id: string; label: string; items: { id: string; text: string; card: ReactNode }[] };

/** CONTENT-02: the agency's news, then its guides, that hold the words typed in the page's search bar. */
export function ShelfGroups({ groups, lang }: { groups: ShelfGroup[]; lang: Lang }) {
  const t = portalWords(lang);
  const q = useListSearch()?.words ?? "";
  const shown = groups.map((g) => ({ ...g, items: g.items.filter((x) => rowMatches(x.text, q)) })).filter((g) => g.items.length > 0);
  if (!shown.length)
    return (
      <Card>
        <CardBody>
          <EmptyState size="sm" icon={<Search aria-hidden />} title={t.noMatches(q.trim())} description={t.noMatchesText} />
        </CardBody>
      </Card>
    );
  return shown.map((g) => (
    <div key={g.id} className="flex flex-col gap-1.5">
      <Heading level={3} size={6} id={`shelf-${g.id}`}>{g.label}</Heading>
      <div className="@container">
        <ul aria-labelledby={`shelf-${g.id}`} className={`grid grid-cols-1 gap-3 md:gap-4 ${COLUMNS[Math.min(g.items.length, 3)]}`}>
          {g.items.map((x) => (
            <Fragment key={x.id}>{x.card}</Fragment>
          ))}
        </ul>
      </div>
    </div>
  ));
}
