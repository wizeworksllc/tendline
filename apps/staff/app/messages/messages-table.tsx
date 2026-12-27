"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { messageSortStart, type MessageListQuery, type MessageSort, type MessageView, type WebsiteMessage, type WebsiteMessageList } from "@tendline/contracts";
import { ChevronRight } from "@tendline/ui/icons";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { FoundList } from "@/components/found-list";
import { useWords } from "@/components/lang";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { messageColumns, messagePage, messageState } from "./messages";
import { findMessages } from "./search-actions";

/** WEB-16: the messages the page drew, or the ones the words typed in the search bar find. */
export function MessageResults({ filters, view, children }: { filters: MessageListQuery; view: MessageView; children: React.ReactNode }) {
  const w = useWords().t.clients.messages;
  return (
    <FoundList
      filters={filters}
      find={findMessages}
      words={{ searching: w.searching, none: w.noMatch, noneText: w.noMatchText, found: w.found }}
      show={(list: WebsiteMessageList) => <MessagesTable items={list.items} view={view} />}
    >
      {children}
    </FoundList>
  );
}

/** WEB-16, D-160: who wrote, what about with its first words, when it came and if it still waits. A row opens the message beside the list. */
export function MessagesTable({ items, view }: { items: WebsiteMessage[]; view: MessageView }) {
  const { lang, t, terms, f } = useWords();
  const w = t.clients.messages;
  const columns = messageColumns(lang);
  const head = (key: MessageSort, className?: string) => <SortHead column={columns[key]} start={messageSortStart(view)} {...(className ? { className } : {})} />;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            {head("name")}
            {head("about")}
            {head("received", "@xl:@max-3xl:hidden")}
            {head("status")}
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((m) => {
            const state = messageState(m, lang);
            const day = f.label(f.shortDay(m.receivedAt.day));
            return (
              <tr key={m.id} className="row-link-host">
                {/* On a phone the whole row is this cell: who, how long it has waited, what about, and the first words. */}
                <th scope="row" className="max-w-64 font-normal @max-xl:max-w-none @max-xl:basis-full">
                  <span className="flex min-w-0 items-center gap-3 @max-xl:items-start">
                    <PersonAvatar name={m.name} photoId={null} size="sm" label={false} className="flex-none" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex min-w-0 items-baseline justify-between gap-3">
                        <Link href={messagePage(m.id)} scroll={false} className="row-link min-w-0 truncate font-semibold" aria-label={w.open(m.name, day)}>{m.name}</Link>
                        <span className="flex-none text-sm text-secondary @xl:hidden">{m.waitedDays === null ? w.done : m.waitedDays === 0 ? w.today : f.days(m.waitedDays)}</span>
                      </span>
                      <span className="truncate text-sm text-secondary @max-xl:hidden">{m.email ?? m.phone}</span>
                      <span className="truncate @xl:hidden">{terms.messageTopic[m.topic]}</span>
                      <span className="truncate text-sm text-secondary @xl:hidden" lang={m.lang}>{m.body}</span>
                    </span>
                    <ChevronRight aria-hidden className="size-4 flex-none self-center text-secondary @xl:hidden" />
                  </span>
                </th>
                <td className="w-full max-w-0 min-w-44 @max-xl:hidden">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold">{terms.messageTopic[m.topic]}</span>
                    <span className="truncate text-sm text-secondary" lang={m.lang}>{m.body}</span>
                  </span>
                </td>
                <td className="whitespace-nowrap tabular-nums @max-3xl:hidden">
                  <span className="flex flex-col">
                    <span>{day}</span>
                    <span className="text-sm text-secondary">{f.clock(m.receivedAt.time)}</span>
                  </span>
                </td>
                <td className="@max-xl:hidden"><StateLabel text={state.text} tone={state.tone} /></td>
                <OpenCell />
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
