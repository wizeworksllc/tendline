"use client";

import { Fragment, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Card, CardBody, EmptyState, Field, FieldControl, FieldLabel, Input, InputGroup, InputGroupAddon, InputGroupButton, Table } from "@wizeworks/silicaui-react";
import { portalWords, type Lang } from "@tendline/i18n";
import { Search, X } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListToolbar } from "@tendline/ui/list-toolbar";

/** One document, drawn on the server as a phone row and a table row. find: the words the search reads. */
export type DocumentListRow = { key: string; find: string; row: ReactNode; line: ReactNode };

/** "Rene Núñez" matches "rene nunez": case and accents fold away. */
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * PORTAL-02: the documents with a search over each title and who it is for, as you type. The typed words stay
 * in the page, never in the address, because a name may be in them. The search sits above the list, at the right
 * (ListToolbar, "Search on list pages" in layout.md). A phone or tablet gets one list; a computer gets a table.
 */
export function DocumentList({ rows, many, lang }: { rows: DocumentListRow[]; many: boolean; lang: Lang }) {
  const t = portalWords(lang);
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const folded = useMemo(() => rows.map((r) => fold(r.find)), [rows]);
  const needles = fold(q).split(/\s+/).filter(Boolean);
  const shown = needles.length ? rows.filter((_, i) => needles.every((w) => folded[i]!.includes(w))) : rows;
  const clear = () => {
    setQ("");
    input.current?.focus();
  };

  return (
    // D-143: the search sits at the top of the list's card; on a phone, in a card of its own.
    <IndexList
      toolbar={
        <ListToolbar>
            <Field className="w-full sm:w-72">
              <FieldLabel className="sr-only">{t.documentSearch}</FieldLabel>
              <InputGroup className="w-full">
                <InputGroupAddon placement="start">
                  <Search aria-hidden className="size-4" />
                </InputGroupAddon>
                <FieldControl
                  // The browser's own × is hidden: the clear button below says its name in the reader's language.
                  render={<Input ref={input} type="search" className={`input-affix-start w-full [&::-webkit-search-cancel-button]:appearance-none ${q ? "input-affix-end" : ""}`} />}
                  value={q}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)}
                  placeholder={t.documentSearch}
                  autoComplete="off"
                  enterKeyHint="search"
                />
                {q && (
                  <InputGroupAddon placement="end">
                    <InputGroupButton aria-label={t.clearSearch} onClick={clear}>
                      <X aria-hidden className="size-4" />
                    </InputGroupButton>
                  </InputGroupAddon>
                )}
              </InputGroup>
            </Field>
          </ListToolbar>
      }
    >
      {shown.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              size="sm"
              icon={<Search aria-hidden />}
              title={t.noDocumentMatch(q.trim())}
              description={t.noMatchesText}
              actions={<Button onClick={clear}>{t.clearSearch}</Button>}
            />
          </CardBody>
        </Card>
      ) : (
        <>
          {/* A phone or tablet: one list, each row the width of the screen. */}
          <Card className="lg:hidden">
            <CardBody className="py-1">
              <ul className="flex flex-col">
                {shown.map((r) => (
                  <li key={r.key} className="border-t border-base-300 first:border-t-0">
                    {r.row}
                  </li>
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
                  <th scope="col">{t.colDocument}</th>
                  {many && <th scope="col">{t.colFor}</th>}
                  <th scope="col">{t.colDetails}</th>
                  <th scope="col">{t.colStatus}</th>
                  <th scope="col">
                    <span className="sr-only">{t.opensFile}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <Fragment key={r.key}>{r.line}</Fragment>
                ))}
              </tbody>
            </Table>
          </Card>
        </>
      )}
    </IndexList>
  );
}
