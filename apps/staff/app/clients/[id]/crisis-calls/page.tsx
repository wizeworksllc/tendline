import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Card, CardBody, EmptyState, Heading, List, ListRow, MetadataItem, MetadataList, Stat, StatDesc, StatTitle, StatValue, Stats,
} from "@wizeworks/silicaui-react";
import type { CrisisCall } from "@tendline/contracts";
import { PhoneCall } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { Pager } from "@/components/pager";
import { listCalls } from "@/app/crisis/data";
import { DoneButton } from "@/app/crisis/done-button";
import { followUpState, received } from "@/lib/crisis";
import { formatShortDay } from "@/lib/format";
import { shiftDay } from "@/lib/visits";
import { words } from "@/lib/words";
import { getClient } from "../../data";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";
import { getWords } from "@/lib/lang";

export const metadata: Metadata = { title: "Client crisis calls" };

const PAGE_SIZE = 50;
/** The numbers above the list count this many days back. */
const SUMMARY_DAYS = 90;

/** One call in full: who called, what happened, what was done, and what comes next. */
async function CallDetail({ call, now, canMark }: { call: CrisisCall; now: string; canMark: boolean }) {
  const { lang } = await getWords();
  const follow = followUpState(call.followUp, lang);
  return (
    <Card id="call" className="scroll-mt-20">
      <CardBody className="gap-4">
        <div className="flex flex-col gap-0.5">
          <Heading level={2} size={6}>{received(call.receivedAt, now, lang)}</Heading>
          <p className="text-secondary">
            Taken by {call.takenBy.name}
            {call.minutes !== null && ` · ${call.minutes} min`}
          </p>
        </div>
        <MetadataList className="grid-cols-1 gap-x-6 sm:grid-cols-[max-content_1fr] [&_.metadata-list-value]:text-start">
          <MetadataItem label="Caller">{call.caller}</MetadataItem>
          {call.concerns.length > 0 && <MetadataItem label="What’s happening">{call.concerns.map((c) => words.crisisConcern[c]).join(", ")}</MetadataItem>}
          <MetadataItem label="What happened"><span className="whitespace-pre-line">{call.situation}</span></MetadataItem>
          <MetadataItem label="What was done"><span className="whitespace-pre-line">{call.actions}</span></MetadataItem>
          <MetadataItem label="Outcome">{words.crisisOutcome[call.outcome]}</MetadataItem>
          <MetadataItem label="Follow-up">
            {follow ? (
              <span className="flex flex-col items-start gap-1.5">
                <StateLabel {...follow} />
                {call.followUp.note && <span className="whitespace-pre-line">{call.followUp.note}</span>}
                {call.followUp.doneOn ? (
                  <span className="text-secondary">Done {formatShortDay(call.followUp.doneOn)}</span>
                ) : (
                  canMark && <DoneButton id={call.id} />
                )}
              </span>
            ) : (
              <span className="text-secondary">None needed</span>
            )}
          </MetadataItem>
        </MetadataList>
      </CardBody>
    </Card>
  );
}

/** CRISIS-02, CRISIS-04: the client's crisis calls, newest first, with one open in full beside the list. */
export default async function ClientCallsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const [client, list, can] = await Promise.all([getClient(id), listCalls({ view: "all", client: id, page: q.page }), rights()]);
  if (!client) notFound();
  const now = await readerToday();
  const { lang } = await getWords();
  const chosen = list.items.find((k) => k.id === q.call) ?? list.items[0];
  const since = shiftDay(now, -SUMMARY_DAYS);
  const recent = list.items.filter((k) => k.receivedAt.day >= since);
  const href = (call: string) => {
    const p = new URLSearchParams();
    if (q.page) p.set("page", q.page);
    p.set("call", call);
    // The anchor brings the call into view on a phone, where it sits below the list.
    return `/clients/${id}/crisis-calls?${p}#call`;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-secondary">Every call about this client to the crisis line. Open one to see what was done and its follow-up.</p>
      </div>

      {list.items.length > 0 && (
        <Stats className="grid w-full auto-cols-fr grid-flow-col bg-base-100 [&_.stat-value]:max-sm:text-2xl [&_.stat]:max-sm:px-4">
          <Stat>
            <StatTitle>Calls</StatTitle>
            <StatValue className="tabular-nums">{recent.length}</StatValue>
            <StatDesc>Last {SUMMARY_DAYS} days</StatDesc>
          </Stat>
          <Stat>
            <StatTitle>Visits sent</StatTitle>
            <StatValue className="tabular-nums">{recent.filter((k) => k.followUp.kind === "visit").length}</StatValue>
          </Stat>
          <Stat>
            <StatTitle>{words.crisisOutcome.emergency}</StatTitle>
            <StatValue className="tabular-nums">{recent.filter((k) => k.outcome === "emergency").length}</StatValue>
          </Stat>
        </Stats>
      )}

      {chosen ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <Card>
              <List aria-label="Calls">
                {list.items.map((k) => {
                  const follow = followUpState(k.followUp, lang);
                  const current = k.id === chosen.id;
                  return (
                    <ListRow key={k.id} className={current ? "bg-primary/5" : undefined}>
                      <Link href={href(k.id)} aria-current={current ? "true" : undefined} className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                          <span className="font-semibold">{received(k.receivedAt, now, lang)}</span>
                          <span className="text-sm text-secondary">{words.crisisOutcome[k.outcome]}</span>
                        </span>
                        <span className="line-clamp-2 text-sm text-secondary">{k.situation}</span>
                        {follow && !k.followUp.doneOn && <span className="mt-1"><StateLabel {...follow} /></span>}
                      </Link>
                    </ListRow>
                  );
                })}
              </List>
            </Card>
            <Pager page={list.page} pageSize={PAGE_SIZE} total={list.counts.all} />
          </div>
          <CallDetail call={chosen} now={now} canMark={can.crisisLog} />
        </div>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<PhoneCall aria-hidden />}
              title="No crisis calls"
              description="Calls about this client show here once they are logged."
              actions={client.status !== "discharged" && can.crisisLog ? <Link href={`/crisis/new?client=${id}`} className="btn">Log crisis call</Link> : undefined}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
