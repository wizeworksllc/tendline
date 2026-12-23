import type { Metadata } from "next";
import { Card, CardBody, List, ListRow } from "@wizeworks/silicaui-react";
import { ALL_VIEW_PAGE, MESSAGE_VIEWS, type MessageView, type WebsiteMessageList } from "@tendline/contracts";
import { PageHeader } from "@tendline/ui/page-header";
import { Pager } from "@/components/pager";
import { pageOf } from "@/lib/page-of";
import { StatusTabs } from "@/components/status-tabs";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { readerZone } from "@/lib/zone";
import { MessageActions } from "./message-actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.messages.title };
}

async function getMessages(view: MessageView, page: number): Promise<WebsiteMessageList> {
  const res = await api(`/website-messages?view=${view}&page=${page}`);
  if (!res.ok) throw new Error(`GET /website-messages failed with ${res.status}`);
  return (await res.json()) as WebsiteMessageList;
}

/**
 * WEB-16: what visitors wrote on the website's contact page. Waiting ones
 * oldest first, so the longest wait is on top; done ones newest first. Each
 * shows who wrote, how to answer, what it is about and the whole message.
 */
export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ view?: string; page?: string }> }) {
  const raw = await searchParams;
  const view = MESSAGE_VIEWS.find((v) => v === raw.view) ?? "open";
  const [list, zone, { t, terms, f }] = await Promise.all([getMessages(view, pageOf(raw.page)), readerZone(), getWords()]);
  const w = t.clients.messages;
  const when = (iso: string) => f.stamp(iso, zone ?? undefined);

  return (
    <div className="flex max-w-4xl flex-col gap-page">
      <PageHeader title={w.title} description={w.lede} />
      <StatusTabs
        label={w.tabs}
        tabs={MESSAGE_VIEWS.map((v) => ({ label: { open: w.waiting, done: w.done, all: w.all }[v], href: v === "open" ? "/messages" : `/messages?view=${v}`, count: list.counts[v], current: v === view }))}
      />
      {list.items.length ? (
        <Card>
          <CardBody className="gap-0 px-5 py-1 sm:px-6">
            <List>
              {list.items.map((m) => (
                <ListRow key={m.id} className="flex flex-col items-stretch gap-3 border-t border-base-300 px-0 py-4 first:border-t-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span className="font-semibold">{m.name}</span>
                    <span className="text-sm text-secondary">{when(m.receivedAt)}</span>
                  </div>
                  <p className="text-sm text-secondary">
                    {[terms.messageTopic[m.topic], m.email, m.phone, m.lang === "es" ? w.inSpanish : null].filter(Boolean).join(" · ")}
                  </p>
                  <p className="whitespace-pre-line break-words">{m.body}</p>
                  {m.doneAt && <p className="text-sm text-secondary">{w.doneBy(m.doneBy, when(m.doneAt))}</p>}
                  <MessageActions message={m} />
                </ListRow>
              ))}
            </List>
          </CardBody>
        </Card>
      ) : (
        <p className="text-secondary">{{ open: w.noneWaiting, done: w.noneDone, all: w.noneAll }[view]}</p>
      )}
      {view === "all" && <Pager page={list.page} pageSize={ALL_VIEW_PAGE} total={list.counts.all} />}
    </div>
  );
}
