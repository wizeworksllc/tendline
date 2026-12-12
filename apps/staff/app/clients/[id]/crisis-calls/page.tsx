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
import { shiftDay } from "@/lib/visits";
import { getClient } from "../../data";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";
import { getWords } from "@/lib/lang";
import { TabLede } from "@/components/tab-lede";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.crisisCalls.pageTitle };
}

const PAGE_SIZE = 50;
/** The numbers above the list count this many days back. */
const SUMMARY_DAYS = 90;

/** One call in full: who called, what happened, what was done, and what comes next. */
async function CallDetail({ call, now, canMark }: { call: CrisisCall; now: string; canMark: boolean }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.clients.crisisCalls;
  const follow = followUpState(call.followUp, lang);
  return (
    <Card id="call" className="scroll-mt-20">
      <CardBody className="gap-4">
        <div className="flex flex-col gap-0.5">
          <Heading level={2} size={6}>{received(call.receivedAt, now, lang)}</Heading>
          <p className="text-secondary">
            {w.takenBy(call.takenBy.name)}
            {call.minutes !== null && ` · ${f.duration(call.minutes)}`}
          </p>
        </div>
        <MetadataList className="grid-cols-1 gap-x-6 sm:grid-cols-[max-content_1fr] [&_.metadata-list-value]:text-start">
          <MetadataItem label={w.caller}>{call.caller}</MetadataItem>
          {call.callerLanguage && <MetadataItem label={w.callerLanguage}>{terms.language[call.callerLanguage]}</MetadataItem>}
          {call.concerns.length > 0 && <MetadataItem label={w.happening}>{call.concerns.map((c) => terms.crisisConcern[c]).join(", ")}</MetadataItem>}
          {/* One step a line: step titles hold commas of their own ("Lower your voice, give space"). */}
          {call.stepsUsed.length > 0 && (
            <MetadataItem label={w.stepsUsed}>
              <ul className="flex list-disc flex-col gap-1 ps-5">
                {call.stepsUsed.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </MetadataItem>
          )}
          <MetadataItem label={w.happened}><span className="whitespace-pre-line">{call.situation}</span></MetadataItem>
          <MetadataItem label={w.done}>
            {call.actions ? <span className="whitespace-pre-line">{call.actions}</span> : <span className="text-secondary">{w.notEntered}</span>}
          </MetadataItem>
          <MetadataItem label={w.outcome}>{terms.crisisOutcome[call.outcome]}</MetadataItem>
          <MetadataItem label={w.followUp}>
            {follow ? (
              <span className="flex flex-col items-start gap-1.5">
                <StateLabel {...follow} />
                {call.followUp.note && <span className="whitespace-pre-line">{call.followUp.note}</span>}
                {call.followUp.doneOn ? (
                  <span className="text-secondary">{w.doneOn(f.dateShort(call.followUp.doneOn))}</span>
                ) : (
                  canMark && <DoneButton id={call.id} />
                )}
              </span>
            ) : (
              <span className="text-secondary">{w.noneNeeded}</span>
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
  const { lang, t, terms } = await getWords();
  const w = t.clients.crisisCalls;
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
      <TabLede text={w.lede} />

      {list.items.length > 0 && (
        <Stats className="grid w-full auto-cols-fr grid-flow-col bg-base-100 [&_.stat-value]:max-sm:text-2xl [&_.stat]:max-sm:px-4">
          <Stat>
            <StatTitle>{w.calls}</StatTitle>
            <StatValue className="tabular-nums">{recent.length}</StatValue>
            <StatDesc>{w.lastDays(SUMMARY_DAYS)}</StatDesc>
          </Stat>
          <Stat>
            <StatTitle>{w.visitsSent}</StatTitle>
            <StatValue className="tabular-nums">{recent.filter((k) => k.followUp.kind === "visit").length}</StatValue>
          </Stat>
          <Stat>
            <StatTitle>{terms.crisisOutcome.emergency}</StatTitle>
            <StatValue className="tabular-nums">{recent.filter((k) => k.outcome === "emergency").length}</StatValue>
          </Stat>
        </Stats>
      )}

      {chosen ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <Card>
              <List aria-label={w.calls}>
                {list.items.map((k) => {
                  const follow = followUpState(k.followUp, lang);
                  const current = k.id === chosen.id;
                  return (
                    <ListRow key={k.id} className={current ? "bg-primary/5" : undefined}>
                      <Link href={href(k.id)} aria-current={current ? "true" : undefined} className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                          <span className="font-semibold">{received(k.receivedAt, now, lang)}</span>
                          <span className="text-sm text-secondary">{terms.crisisOutcome[k.outcome]}</span>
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
              title={w.none}
              description={w.noneText}
              actions={client.status !== "discharged" && can.crisisLog ? <Link href={`/crisis/new?client=${id}`} className="btn">{t.clients.record.logCrisisCall}</Link> : undefined}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
