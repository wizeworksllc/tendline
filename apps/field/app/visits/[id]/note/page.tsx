import { notFound, redirect } from "next/navigation";
import { Card, CardBody } from "@wizeworks/silicaui-react";
import type { MyDay, MyVisit, SessionNotePage } from "@tendline/contracts";
import { Clock } from "@tendline/ui/icons";
import { StateLabel, statusTone } from "@/components/state-label";
import { Fact, type Words } from "@/components/today/top-card";
import { Checks, FACTS, UnitsFact } from "@/components/visit/facts";
import { RecordedCard } from "@/components/visit/recorded-card";
import { CostsCard } from "@/components/visit/costs-card";
import { UpNextCard } from "@/components/visit/side-cards";
import { VisitBar } from "@/components/visit/visit-bar";
import { api, getAiAvailable, getBranding } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { dayStops, nextAfter } from "@/lib/today";
import { myVisit } from "@/lib/visit";
import { readerToday } from "@/lib/zone";
import { NoteForm } from "./note-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.note.title };
}

/** VISIT-21: the visit after check-out: the note to sign, what was recorded, the miles and expenses, and the next stop. */
export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const mine = await myVisit(id);
  const v = mine.visit;
  // While the visit runs, the note is a part of the visit.
  if (v.status === "scheduled" || (v.status === "in_progress" && !v.checkOut)) redirect(`/visits/${id}?tab=note`);
  const res = await api(`/visits/${id}/note`);
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /visits/:id/note failed with ${res.status}`);
  const page = (await res.json()) as SessionNotePage;
  const [today, ai, branding, words] = await Promise.all([readerToday(), page.lock ? false : getAiAvailable(), getBranding(), getWords()]);
  const dayRes = v.scheduledStart.day === today ? await api("/me/day") : null;
  const next = dayRes?.ok ? nextAfter(dayStops((await dayRes.json()) as MyDay), id) : undefined;
  const { t, terms } = words;
  const open = page.lock === null;
  const state = v.status === "in_progress" ? <StateLabel text={t.visit.notSigned} tone="warning" /> : <StateLabel text={terms.visitStatus[v.status]} tone={statusTone(v.status)} />;
  return (
    <NoteForm
      key={id}
      initial={page}
      today={today}
      ai={ai}
      frame={{
        bar: <VisitBar mine={mine} state={state} crisisLine={branding!.crisisLineNumber} words={words} />,
        time: <TimeDone mine={mine} today={today} words={words} />,
        side: (
          <>
            {v.checkIn && <RecordedCard visitId={id} client={clientName(v.client)} goals={mine.goals} behaviors={mine.behaviors} last={mine.lastTime} open={open} />}
            {/* Miles and expenses close with the first signature; a visit sent back opens only its note and what was recorded. */}
            {v.checkIn && <CostsCard visit={v} flagPercent={mine.limits.mileageFlagPercent} open={open && v.status === "in_progress"} />}
            <UpNextCard stop={next} words={words} />
          </>
        ),
      }}
    />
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
          <Checks mine={mine} words={words} />
          {v.status === "in_progress" && <UnitsFact mine={mine} words={words} />}
        </div>
      </CardBody>
    </Card>
  );
}
