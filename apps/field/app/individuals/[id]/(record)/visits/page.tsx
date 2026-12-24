import Link from "next/link";
import { Card, CardBody, List, ListRow } from "@wizeworks/silicaui-react";
import { NOTE_WRITERS, roleCan, type MyClientPastVisit } from "@tendline/contracts";
import { ChevronRight, Plus } from "@tendline/ui/icons";
import { person, personVisits } from "@/app/individuals/data";
import { CallRows } from "@/components/call-rows";
import { CardHead } from "@/components/card-head";
import { HoursCard } from "@/components/individual/hours-card";
import { RecordGrid } from "@/components/individual/record-grid";
import { WriterPills } from "@/components/individual/writer-pills";
import { StateLabel, statusTone } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";
import { reviewerSaid } from "@/lib/individual";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";

/** VISIT-20, VISIT-23: the team's next visits, then the last ones with what the notes say. A teammate's booked visit has nothing to open. */
export default async function VisitsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ who?: string }> }) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const who = NOTE_WRITERS.find((x) => x === asked.who) ?? "everyone";
  const [k, visits, words, me] = await Promise.all([person(id), personVisits(id, who), getWords(), signedIn()]);
  const { t, f, terms } = words;
  const w = t.clients.visits;
  const base = `/individuals/${id}`;

  return (
    <RecordGrid
      side={
        <>
          <HoursCard units={k.units} words={words} />
          <Card>
            <CardBody className="gap-1">
              <CardHead title={w.team(k.client.firstName)} />
              {visits.team.length ? (
                <CallRows rows={visits.team.map((p) => ({ key: p.id, name: p.name, who: terms.caseRole[p.role], phone: p.phone }))} words={words} />
              ) : (
                <p className="text-sm text-secondary">{w.noTeam}</p>
              )}
            </CardBody>
          </Card>
        </>
      }
    >
      <Card>
        <CardBody className="gap-1">
          <CardHead title={w.coming} href="/schedule" link={t.home.seeSchedule} />
          {visits.coming.length === 0 && <p className="text-sm text-secondary">{w.noComing}</p>}
          <List className="-mx-2">
            {visits.coming.map((v) => {
              const when = <>{f.label(f.day(v.start.day, visits.today))}, <span className="whitespace-nowrap">{f.clockRange(v.start.time, v.end.time)}</span></>;
              return (
                <ListRow key={v.id} className={`min-h-14 items-center gap-3 px-2 py-2 ${v.mine ? "row-link-host" : ""}`}>
                  <span className="flex min-w-0 flex-1 flex-col">
                    {v.mine ? <Link href={`/visits/${v.id}`} className="row-link font-semibold text-base-content no-underline">{when}</Link> : <span className="font-semibold">{when}</span>}
                    <span className="text-sm text-secondary">{w.by(v.mine ? w.you : v.staff, v.service)}</span>
                  </span>
                  {v.underWay ? <StateLabel text={t.home.checkedIn} tone="ok" size="sm" /> : v.late && <StateLabel text={t.home.lateShort} tone="warning" size="sm" />}
                  {v.mine && <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />}
                </ListRow>
              );
            })}
          </List>
          {/* SCHED-06: book this individual's visits from here, the individual already chosen. */}
          {roleCan(me.roles, "schedule", "write") && (
            <Link href={`/schedule/new?client=${id}`} className="btn mt-2 self-start max-sm:min-h-11">
              <Plus aria-hidden />
              {t.schedule.book}
            </Link>
          )}
        </CardBody>
      </Card>

      <Card className="@container">
        <CardBody className="gap-2">
          <CardHead title={w.past} {...(visits.notes > 0 ? { href: `${base}/notes${who === "mine" ? "?who=mine" : ""}`, link: t.teamNotes.all(visits.notes) } : {})} />
          <WriterPills base={`${base}/visits`} who={who} />
          {visits.past.length === 0 && <p className="text-sm text-secondary">{who === "mine" ? w.noMine : w.noPast}</p>}
          <List className="-mx-2">
            {visits.past.map((v) => (
              <PastVisit key={v.id} visit={v} from={`${base}/visits`} words={words} />
            ))}
          </List>
        </CardBody>
      </Card>
    </RecordGrid>
  );
}

/** One visit that is over. The reader's own opens where they write its note; someone else's opens as a note to read. */
function PastVisit({ visit: v, from, words: { t, f, terms } }: { visit: MyClientPastVisit; from: string; words: Words }) {
  const w = t.clients.visits;
  const by = v.mine ? w.you : v.staff;
  // D-128: a visit over and not submitted is still owed, whatever its note.
  const owed = v.status === "in_progress";
  // A visit nobody came to has no note: it opens as the visit.
  const noNote = v.status === "missed" || v.status === "scheduled";
  const href = !v.mine && v.noteId ? `/notes/${v.noteId}?from=${from}` : noNote ? `/visits/${v.id}` : `/visits/${v.id}/service-log`;
  return (
    <ListRow className="row-link-host items-start gap-3 px-2 py-3">
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 @xl:grid @xl:grid-cols-[14rem_minmax(0,1fr)_auto] @xl:items-start @xl:gap-x-4">
        <span className="flex w-full flex-col @xl:w-auto">
          <Link href={href} className="row-link font-semibold text-base-content no-underline">{f.label(f.longDay(v.start.day))}</Link>
          <span className="text-sm text-secondary">{v.minutes === null ? by : w.by(by, f.duration(v.minutes))}</span>
        </span>
        <StateLabel text={owed ? t.visit.notSubmitted : terms.visitStatus[v.status]} tone={owed ? "warning" : statusTone(v.status)} size="sm" />
        <span className="flex w-full min-w-0 flex-col text-sm @xl:col-start-2 @xl:row-start-1">
          {/* D-146: the service in full and its units, then what was done, one line, whole on hover. */}
          <span className="flex min-w-0 whitespace-pre">
            <span className="truncate font-medium">{v.service.name}</span>
            {v.units !== null && <span className="flex-none text-secondary"> · {f.units(v.units, v.service.unit)}</span>}
          </span>
          {!noNote && <span className="truncate text-secondary" title={v.servicesPerformed ?? undefined}>{v.servicesPerformed ?? t.serviceLogs.notWritten}</span>}
          {/* What the reviewer asks for when the note came back, else the start of the note. */}
          {(v.sentBack || v.words) && <span className="line-clamp-2">{v.sentBack ? reviewerSaid(v.sentBack, t) : `“${v.words}”`}</span>}
        </span>
      </span>
      <ChevronRight aria-hidden className="mt-1 size-4 shrink-0 text-secondary" />
    </ListRow>
  );
}
