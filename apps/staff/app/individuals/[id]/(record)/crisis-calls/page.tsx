import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Heading, MetadataItem, MetadataList, Stat, StatDesc, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import { StatStrip } from "@tendline/ui/stat-strip";
import { CRISIS_CALL_SORT_START, CRISIS_CALL_VIEWS, LIST_SIZES, listSize, type CrisisCall } from "@tendline/contracts";
import { PhoneCall } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { IndexList } from "@tendline/ui/index-parts";
import { IndexFilters, ListFoot, SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { callColumns } from "@/app/crisis/filters";
import { listCalls } from "@/app/crisis/data";
import { DoneButton } from "@/app/crisis/done-button";
import { followUpState, received } from "@/lib/crisis";
import { shiftDay } from "@/lib/visits";
import { getClient } from "../../../data";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";
import { getWords } from "@/lib/lang";
import { TabLede } from "@/components/tab-lede";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.crisisCalls.pageTitle };
}

/** The newest calls, whatever the list shows: for the numbers, and a link to a call on another page. */
const NEWEST = String(LIST_SIZES[LIST_SIZES.length - 1]);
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
        {/* The same panel heading as Approvals: one line, the details under it. */}
        <div className="flex flex-col gap-0.5">
          <Heading level={2} size={4} id="call-title">{received(call.receivedAt, now, lang)}</Heading>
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
          {call.emergencyCalledAt && <MetadataItem label={w.called911}>{received(call.emergencyCalledAt, now, lang)}</MetadataItem>}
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
  searchParams: Promise<Asked>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const view = CRISIS_CALL_VIEWS.find((v) => v === q.view) ?? "all";
  const [client, list, newest, can] = await Promise.all([
    getClient(id),
    listCalls({ view, client: id, sort: q.sort, size: String(listSize(q.size)), page: q.page }),
    listCalls({ view: "all", client: id, size: NEWEST }),
    rights(),
  ]);
  if (!client) notFound();
  const now = await readerToday();
  const { lang, t, terms } = await getWords();
  const w = t.clients.crisisCalls;
  const chosen = [...list.items, ...newest.items].find((k) => k.id === q.call) ?? list.items[0];
  const all = callColumns(t);
  const columns = [{ ...all.received, label: w.received }, all.outcome, all.follow];
  const head = (c: (typeof columns)[number]) => <SortHead column={c} start={CRISIS_CALL_SORT_START} />;
  const since = shiftDay(now, -SUMMARY_DAYS);
  const recent = newest.items.filter((k) => k.receivedAt.day >= since);
  const href = (call: string) => {
    const p = new URLSearchParams(Object.entries({ view: q.view, sort: q.sort, size: q.size, page: q.page, call }).filter(([, v]) => v) as [string, string][]);
    // The anchor brings the call into view on a phone, where it sits below the list.
    return `/individuals/${id}/crisis-calls?${p}#call`;
  };

  return (
    <div className="flex flex-col gap-page">
      <TabLede text={w.lede} />

      {newest.items.length > 0 && (
        <StatStrip>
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
        </StatStrip>
      )}

      {newest.items.length > 0 ? (
        // The Approvals layout (D-64): a compact list that takes the room, and the open call at a reading width beside it.
        <div className="grid grid-cols-1 items-start gap-page xl:grid-cols-[minmax(0,1fr)_minmax(22rem,26rem)] 2xl:grid-cols-[minmax(0,1fr)_30rem]">
          <IndexList
            toolbar={
              list.counts.all > ONE_PAGE ? (
                <IndexFilters
                  filters={[{ key: "view", label: w.followUp, icon: "status", start: "all", options: CRISIS_CALL_VIEWS.map((v) => ({ value: v, label: terms.crisisCallView[v], count: list.counts[v] })) }]}
                  find="findFilter"
                  sorts={{ columns, start: CRISIS_CALL_SORT_START }}
                />
              ) : undefined
            }
          >
            <div className="@container min-w-0">
            {list.items.length ? (
            <Card>
              <Table size="sm" stack="xl" aria-label={w.calls}>
                <thead>
                  <tr>
                    {head(columns[0]!)}
                    {head(columns[1]!)}
                    <th scope="col" className="hidden @3xl:table-cell">{w.happened}</th>
                    {head(columns[2]!)}
                  </tr>
                </thead>
                <tbody>
                  {list.items.map((k) => {
                    const follow = followUpState(k.followUp, lang);
                    const current = k.id === chosen?.id;
                    return (
                      <tr key={k.id} aria-current={current ? "true" : undefined} className="row-link-host">
                        <th scope="row" className="font-normal">
                          <div className="flex flex-col @max-xl:flex-row @max-xl:items-baseline @max-xl:gap-2">
                            <Link href={href(k.id)} className="row-link whitespace-nowrap font-semibold">{received(k.receivedAt, now, lang)}</Link>
                            <span className="flex min-w-0 items-center gap-1.5 text-sm text-secondary">
                              <PersonAvatar name={k.takenBy.name} photoId={null} size="xs" label={false} className="flex-none" />
                              <span className="truncate">{k.takenBy.name}</span>
                            </span>
                          </div>
                        </th>
                        <td className="whitespace-nowrap">{terms.crisisOutcome[k.outcome]}</td>
                        <td className="hidden w-full max-w-0 @3xl:table-cell">
                          <span className="block truncate text-secondary">{k.situation}</span>
                        </td>
                        <td className="whitespace-nowrap">
                          {follow && !k.followUp.doneOn ? <StateLabel {...follow} /> : <span className="text-secondary">{k.followUp.doneOn ? w.followedUp : "—"}</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </Card>
            ) : (
              <Card>
                <CardBody>
                  <EmptyState size="sm" icon={<PhoneCall aria-hidden />} title={terms.crisisCallViewEmpty[view]} />
                </CardBody>
              </Card>
            )}
            </div>
            <ListFoot page={list.page} total={list.counts[view]} />
          </IndexList>
          {chosen && (
            <section aria-labelledby="call-title" className="min-w-0 xl:sticky xl:top-6">
              <CallDetail call={chosen} now={now} canMark={can.crisisLog} />
            </section>
          )}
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
