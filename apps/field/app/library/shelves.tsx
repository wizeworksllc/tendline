"use client";

import Link from "next/link";
import { usePageAddress } from "@/components/page-behind";
import { useMemo, useState } from "react";
import { Badge, Card, CardBody, EmptyState, Field, FieldControl, FieldLabel, Heading, Input, InputGroup, InputGroupAddon, InputGroupButton, List, ListRow } from "@wizeworks/silicaui-react";
import { MY_LIBRARY_KINDS, type ContentRow, type MyLibraryKind } from "@tendline/contracts";
import { ChevronRight, Search, X } from "@tendline/ui/icons";
import { IndexFilters as Toolbar } from "@tendline/ui/index-filters";
import { useWords } from "@/components/lang";
import { KindIcon, MarkBadge, rowMark } from "./marks";
import { IndexList } from "@/components/index-parts";

/**
 * CONTENT-02, CONTENT-05, D-131: the toolbar over News and library, then the two shelves. Kind of item first
 * (it starts on Everything, kept as `?kind=`), the search at the end. The choice changes the address in
 * place and the rows are filtered here, so the copy kept on the phone (sw.js) still filters with no signal.
 * The typed words stay in the page, never in the address.
 */
export function Shelves({ announcements, articles }: { announcements: ContentRow[]; articles: ContentRow[] }) {
  const { t, terms } = useWords();
  const w = t.library;
  const { params } = usePageAddress();
  const kind: MyLibraryKind = MY_LIBRARY_KINDS.find((x) => x === params.get("kind")) ?? "all";
  const [q, setQ] = useState("");
  const match = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (rows: ContentRow[]) => (words.length ? rows.filter((x) => words.every((word) => x.title.toLowerCase().includes(word))) : rows);
  }, [q]);
  const counts: Record<MyLibraryKind, number> = { all: announcements.length + articles.length, announcement: announcements.length, article: articles.length };
  const shelves = [
    { key: "announcement" as const, title: w.announcements, empty: w.noAnnouncements, items: match(announcements) },
    { key: "article" as const, title: w.library, empty: w.noArticles, items: match(articles) },
  ].filter((s) => kind === "all" || s.key === kind);
  const none = q.trim() !== "" && shelves.every((s) => !s.items.length);

  return (
    <IndexList cards={true}
      toolbar={
        <Toolbar
          path="/library"
          title={w.title}
          filters={[{ key: "kind", label: w.kind, place: "row", start: "all", options: MY_LIBRARY_KINDS.map((x) => ({ value: x, label: terms.contentView[x], count: counts[x] })) }]}
          params={new URLSearchParams(params)}
          navigate={(href) => window.history.replaceState(null, "", href)}
          words={t.index}
        >
          <Field className="w-full sm:w-72">
            <FieldLabel className="sr-only">{w.search}</FieldLabel>
            <InputGroup className="w-full">
              <InputGroupAddon placement="start">
                <Search aria-hidden className="size-4" />
              </InputGroupAddon>
              <FieldControl
                // The browser's own × is hidden: the clear button below says its name in the reader's language.
                render={<Input type="search" className={`input-affix-start w-full [&::-webkit-search-cancel-button]:appearance-none ${q ? "input-affix-end" : ""}`} />}
                value={q}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)}
                placeholder={w.search}
                autoComplete="off"
                enterKeyHint="search"
              />
              {q && (
                <InputGroupAddon placement="end">
                  <InputGroupButton aria-label={w.clearSearch} onClick={() => setQ("")}>
                    <X aria-hidden className="size-4" />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </Field>
        </Toolbar>
      }
    >
      {none ? (
        <Card>
          <CardBody>
            <EmptyState size="sm" title={w.noMatch} description={w.noMatchText} />
          </CardBody>
        </Card>
      ) : (
        // A phone reads one column; from 768 px both kinds sit side by side, and one kind takes the width.
        <div className={`grid grid-cols-1 gap-page md:items-start ${shelves.length > 1 ? "md:grid-cols-2" : ""}`}>
          {shelves.map((s) => (
            <Shelf key={s.key} title={s.title} empty={s.empty} items={s.items} />
          ))}
        </div>
      )}
    </IndexList>
  );
}

function Shelf({ title, empty, items }: { title: string; empty: string; items: ContentRow[] }) {
  return (
    <Card>
      <CardBody className="gap-1 pb-2">
        <Heading level={2} size={6}>{title}</Heading>
        {items.length ? (
          <List className="-mx-1">
            {items.map((x) => (
              <ListRow key={x.id} className="p-0">
                <Item x={x} />
              </ListRow>
            ))}
          </List>
        ) : (
          <p className="py-2 text-sm text-secondary">{empty}</p>
        )}
      </CardBody>
    </Card>
  );
}

function Item({ x }: { x: ContentRow }) {
  const { t, f } = useWords();
  const mark = rowMark(x, t.library);
  return (
    <Link href={`/library/${x.id}`} className="flex min-h-14 w-full items-start gap-3 rounded-field px-1 py-2.5 text-base-content no-underline hover:bg-base-200">
      <KindIcon kind={x.kind} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={x.unread || x.updated ? "font-semibold" : "font-medium"}>{x.title}</span>
        <span className="text-sm text-secondary">
          {x.publishAt ? t.library.published(f.shortDay(x.publishAt.day)) : null}
          {x.endsOn ? ` · ${t.library.until(f.shortDay(x.endsOn))}` : ""}
        </span>
        {(mark || x.pinned) && (
          <span className="flex flex-wrap gap-1.5">
            <MarkBadge mark={mark} />
            {x.pinned && (
              <Badge color="neutral" variant="soft" className="mt-1">
                {t.library.pinned}
              </Badge>
            )}
          </span>
        )}
      </span>
      <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0 text-secondary" />
    </Link>
  );
}
