import { notFound, redirect } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody } from "@wizeworks/silicaui-react";
import { VISIT_OPEN_STATUSES, type MyDay, type MyVisit, type IndividualNotePage } from "@tendline/contracts";
import { logPlaceText } from "@tendline/i18n";
import { CircleAlert, Clock, MapPin } from "@tendline/ui/icons";
import { PAGE } from "@/components/app-bar";
import { RecordColumns } from "@/components/record-parts";
import { StateLabel, statusTone } from "@/components/state-label";
import { Fact, type Words } from "@/components/today/top-card";
import { Checks, FACTS, UnitsFact } from "@/components/visit/facts";
import { DetailsCard } from "@/components/visit/details-card";
import { LocationCard } from "@/components/visit/location-card";
import { RecordedCard } from "@/components/visit/recorded-card";
import { CostsCard } from "@/components/visit/costs-card";
import { NoteCard } from "@/components/note/note-card";
import { UpNextCard } from "@/components/visit/side-cards";
import { SubmitVisit } from "@/components/visit/submit-visit";
import { VisitBar } from "@/components/visit/visit-bar";
import { api, getBranding, getServiceLogLocation } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { dayStops, nextAfter } from "@/lib/today";
import { myVisit } from "@/lib/visit";
import { readerToday } from "@/lib/zone";

export async function generateMetadata() {
  return { title: (await getWords()).t.serviceLogs.one };
}

/**
 * VISIT-21, D-128: the visit after check-out, its service log: the time and
 * what it bills, the location, what was done, the miles and expenses, and the
 * next stop. The footer submits it. The note is its own record on its own
 * page (`/visits/[id]/note`); this shows only where it stands.
 */
export default async function ServiceLogPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const mine = await myVisit(id);
  const v = mine.visit;
  // While the visit runs, the note is a part of the visit.
  if (v.status === "scheduled" || (v.status === "in_progress" && !v.checkOut)) redirect(`/visits/${id}?tab=note`);
  const res = await api(`/visits/${id}/note`);
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /visits/:id/note failed with ${res.status}`);
  const page = (await res.json()) as IndividualNotePage;
  const [today, branding, words] = await Promise.all([readerToday(), getBranding(), getWords()]);
  const dayRes = v.scheduledStart.day === today ? await api("/me/day") : null;
  const next = dayRes?.ok ? nextAfter(dayStops((await dayRes.json()) as MyDay), id) : undefined;
  const { t, f, terms } = words;
  const place = v.checkIn && (VISIT_OPEN_STATUSES as readonly string[]).includes(v.status) ? await getServiceLogLocation(id) : null;
  // The words, the miles and the expenses close when the visit is submitted.
  const open = (VISIT_OPEN_STATUSES as readonly string[]).includes(v.status);
  const state = v.status === "in_progress" ? <StateLabel text={t.visit.notSubmitted} tone="warning" /> : <StateLabel text={terms.visitStatus[v.status]} tone={statusTone(v.status)} />;
  const back = v.status === "sent_back" ? page.sentBack : null;
  return (
    <>
      <VisitBar mine={mine} state={state} crisisLine={branding!.crisisLineNumber} words={words} />
      {/* D-131: the record's columns. Submit visit is the footer's, fixed at the foot of a phone's screen. */}
      <main className={`${PAGE} pb-36 lg:pb-12`}>
        <RecordColumns
          main={
            <>
              <TimeDone mine={mine} today={today} words={words} />
              {back && (
                <Alert color="warning" variant="soft">
                  <CircleAlert aria-hidden />
                  <AlertContent>
                    <AlertTitle>
                      {back.by ? t.submit.sentBackBy(back.by.name) : t.submit.sentBackOffice}
                      {`, ${f.shortDay(back.at.day)}`}
                    </AlertTitle>
                    <AlertDescription>
                      {back.comment && <span className="mb-1 block whitespace-pre-line font-semibold">“{back.comment}”</span>}
                      {t.submit.sentBackText}
                    </AlertDescription>
                  </AlertContent>
                </Alert>
              )}
              {place && <LocationCard key={`location-${id}`} visitId={id} location={place.location} facilities={place.facilities} />}
              {v.checkIn && <DetailsCard key={`details-${id}`} visitId={id} details={v.serviceLogDetails} form={v.serviceLogForm} open={open} />}
              <NoteCard page={page} today={today} words={words} />
            </>
          }
          side={
            <>
              {/* D-140: what was recorded goes with the note. Only a visit with no note to write keeps it here. */}
              {v.checkIn && !page.template && <RecordedCard visitId={id} client={clientName(v.client)} goals={mine.goals} behaviors={mine.behaviors} last={mine.lastTime} open={open} />}
              {/* Miles and expenses close with the first submit; a visit sent back opens only what was recorded. */}
              {v.checkIn && <CostsCard visit={v} flagPercent={mine.limits.mileageFlagPercent} open={v.status === "in_progress"} />}
              <UpNextCard stop={next} words={words} />
            </>
          }
        />
      </main>
      <SubmitVisit visit={v} />
    </>
  );
}

/** How long the visit was and what it bills, when it was, the checks and the units left. A visit nobody checked into shows its booking. */
function TimeDone({ mine, today, words }: { mine: MyVisit; today: string; words: Words }) {
  const { t, f } = words;
  const v = mine.visit;
  const range = v.checkIn && v.checkOut ? f.clockRange(v.checkIn.time, v.checkOut.time) : t.home.booked(f.clockRange(v.scheduledStart.time, v.scheduledEnd.time));
  return (
    <Card className="@container">
      <CardBody className="gap-3">
        {v.minutes !== null && (
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-3xl font-semibold tabular-nums">{f.duration(v.minutes)}</span>
            {v.units !== null && <span className="text-secondary">{t.visit.bills(f.billed(v.units, v.service.unit))}</span>}
          </span>
        )}
        <div className={FACTS}>
          <Fact icon={<Clock aria-hidden />}>{v.scheduledStart.day === today ? range : `${f.label(f.shortDay(v.scheduledStart.day))}, ${range}`}</Fact>
          {v.serviceLogLocation && !(VISIT_OPEN_STATUSES as readonly string[]).includes(v.status) && (
            <Fact icon={<MapPin aria-hidden />}>{logPlaceText(v.serviceLogLocation, words.lang)}</Fact>
          )}
          <Checks mine={mine} words={words} />
          {v.status === "in_progress" && <UnitsFact mine={mine} words={words} />}
        </div>
      </CardBody>
    </Card>
  );
}
