import type { Metadata } from "next";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { MESSAGE_LIST_QUERY, MESSAGE_VIEWS, messageSortStart, type MessageListQuery } from "@tendline/contracts";
import { PageAlerts } from "@tendline/ui/alerts";
import { Mail } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { listMessages } from "./data";
import { lateGroups, messageColumns, messageFilters } from "./messages";
import { MessageResults, MessagesTable } from "./messages-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.messages.title };
}

/**
 * WEB-16: what visitors wrote on the website's contact page. D-160, the index page standard (D-159): it starts on
 * Waiting with the longest wait on top, and a message opens beside the list. The ones that waited 3 days are in the pill.
 */
export default async function MessagesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const filters: MessageListQuery = Object.fromEntries(MESSAGE_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const view = MESSAGE_VIEWS.find((v) => v === filters.view) ?? "open";
  const [list, { lang, t }] = await Promise.all([listMessages(filters), getWords()]);
  const w = t.clients.messages;

  return (
    <ListSearch>
      <div className="flex flex-col gap-page">
        <PageHeader title={w.title} description={w.lede} actions={<SetUp page="messages" />} />
        <PageAlerts name="messages" groups={lateGroups(list.late, lang)} />
        <IndexList toolbar={<IndexFilters filters={messageFilters(list.counts, lang)} sorts={{ columns: Object.values(messageColumns(lang)), start: messageSortStart(view) }} />}>
          <MessageResults filters={filters} view={view}>
            {list.items.length ? (
              <>
                <MessagesTable items={list.items} view={view} />
                <ListFoot page={list.page} total={list.total} />
              </>
            ) : (
              <Card>
                <CardBody>
                  <EmptyState
                    icon={<Mail aria-hidden />}
                    title={list.counts[view] ? w.noMatch : w.noneTitle}
                    description={list.counts[view] ? undefined : { open: w.noneWaiting, done: w.noneDone, all: w.noneAll }[view]}
                  />
                </CardBody>
              </Card>
            )}
          </MessageResults>
        </IndexList>
      </div>
    </ListSearch>
  );
}
