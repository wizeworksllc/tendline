import Link from "next/link";
import { redirect } from "next/navigation";
import { Button, Card, CardBody } from "@wizeworks/silicaui-react";
import type { MyVisit, SessionNotePage, VisitDetail } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, Clock, FileText, MapPin, PhoneCall, QrCode } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { PlanSteps } from "@/components/plan-steps";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { api, getBranding } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { myVisit } from "@/lib/visit";
import { readerToday } from "@/lib/zone";
import { NoteForm } from "./note/note-form";
import { BehaviorCard } from "./behavior-card";
import { Elapsed } from "./elapsed";

type Words = Awaited<ReturnType<typeof getWords>>;

export async function generateMetadata() {
  return { title: (await getWords()).t.visit.title };
}

export default async function VisitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const mine = await myVisit(id);
  const v = mine.visit;
  const running = v.status === "in_progress" && !v.checkOut;
  if (v.status !== "scheduled" && !running) redirect(`/visits/${id}/note`);
  const [branding, w, note, today] = await Promise.all([getBranding(), getWords(), running ? notePage(id) : null, readerToday()]);
  // From 1024 px the note sits on this screen while the visit runs, beside the plan (the mockup's desktop visit).
  const inline = note?.template && !note.lock ? note : null;
  const { t, terms, f } = w;
  const crisisLine = branding!.crisisLineNumber;

  return (
    <>
      <AppBar start={<BackLink href="/" label={t.visit.backToToday} />} title={running ? t.visit.titleRunning : t.visit.title} sync />
      <main className={`${PAGE} flex flex-col gap-4 pb-32 md:gap-5 lg:pb-12`}>
        {/* A phone reads one column: the visit, its behaviors, the plan, the crisis line. From 1024 px the
            plan steps sit beside the visit; while it runs the note joins them, and from 1280 px it is
            plan, note and visit side by side. */}
        <div className={`flex flex-col gap-4 ${inline && mine.plan ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)]" : inline ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:items-start lg:gap-6" : mine.plan ? "lg:grid lg:grid-cols-2 lg:items-start lg:gap-6" : "max-w-3xl md:gap-5"}`}>
        <div className={`contents lg:flex lg:flex-col lg:gap-5 ${inline ? `lg:col-start-1 lg:row-start-1 ${mine.plan ? "xl:col-start-3" : ""}` : ""}`}>
        <Card className={`order-1 ${running ? "" : "border-primary"}`}>
          <CardBody className="gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-xl font-semibold">{clientName(v.client)}</span>
                <span className="text-sm text-base-content/70">
                  {v.service.name} · {running ? t.visit.checkedIn(f.clock(v.checkIn!.time)) : (v.facility?.name ?? terms.visitLocation[v.location])}
                </span>
              </div>
              {running && mine.minutesSoFar !== null && <Elapsed minutes={mine.minutesSoFar} />}
            </div>
            {running ? <CheckedIn v={v} w={w} /> : <Booked mine={mine} w={w} />}
          </CardBody>
        </Card>

        {running && mine.behaviors.length > 0 && (
          <div className="order-2">
            <BehaviorCard visitId={v.id} client={clientName(v.client)} initial={mine.behaviors} />
          </div>
        )}

        {crisisLine && (
          // A plain link with the button look: a tel: link is not a button, and the server must draw the same tag.
          <a href={`tel:${crisisLine.replace(/[^\d+]/g, "")}`} className="btn btn-lg order-4 h-auto min-h-12 w-full justify-start py-2 text-left whitespace-normal">
            <PhoneCall aria-hidden />
            <span className="flex flex-wrap gap-x-1.5">
              <span>{t.visit.callCrisisLine}</span>
              <span className="font-normal whitespace-nowrap">{crisisLine}</span>
            </span>
          </a>
        )}
        </div>

        {mine.plan && (
          <div className={`order-3 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-7.5rem)] lg:overflow-y-auto ${inline ? "lg:col-start-1 lg:row-start-2 xl:row-start-1" : ""}`}>
            <PlanSteps plan={mine.plan} fullHref={`/plans/${mine.plan.id}?from=/visits/${id}`} />
          </div>
        )}

        {inline && (
          <div className="hidden lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block">
            <NoteForm key={`${inline.note?.version ?? 0}`} initial={inline} today={today} inVisit />
          </div>
        )}
        </div>
      </main>

      <ActionFooter>
        {running ? (
          <div className={`grid grid-cols-2 gap-2 ${inline ? "lg:flex" : ""}`}>
            <Button render={<Link href={`/visits/${id}/note`} />} size="lg" className={inline ? "lg:hidden" : ""}>
              <FileText aria-hidden />
              {t.visit.writeNote}
            </Button>
            <Button render={<Link href={`/visits/${id}/check-out`} />} color="primary" size="lg">
              {t.visit.endVisit}
            </Button>
          </div>
        ) : (
          <Button render={<Link href={`/visits/${id}/check-in`} />} color="primary" size="lg" className="w-full md:w-auto md:px-8">
            {v.facility ? <MapPin aria-hidden /> : <QrCode aria-hidden />}
            {t.home.checkIn}
          </Button>
        )}
      </ActionFooter>
    </>
  );
}

/** The session note for a running visit, or null when the visit has none to write. */
async function notePage(id: string): Promise<SessionNotePage | null> {
  const res = await api(`/visits/${id}/note`);
  return res.ok ? ((await res.json()) as SessionNotePage) : null;
}

/** When the visit is booked, and whether the consultant is early or late for it. */
function Booked({ mine, w }: { mine: MyVisit; w: Words }) {
  const { t, f } = w;
  const v = mine.visit;
  const off = mine.minutesFromStart;
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p className="flex items-center gap-2 text-base-content/70">
        <Clock aria-hidden className="size-4 shrink-0" />
        {t.home.booked(f.clockRange(v.scheduledStart.time, v.scheduledEnd.time))}
      </p>
      {v.late ? (
        <p className="flex items-center gap-2 font-semibold">
          <AlertTriangle aria-hidden className="size-4 shrink-0 text-warning" />
          {t.visit.late(f.duration(off))}
        </p>
      ) : (
        off < 0 && <p className="pl-6 text-base-content/70">{t.visit.startsIn(f.duration(-off))}</p>
      )}
    </div>
  );
}

/** How check-in went: passed, or what the supervisor will look at. */
function CheckedIn({ v, w }: { v: VisitDetail; w: Words }) {
  const { t, terms } = w;
  if (v.verification === "verified") {
    return (
      <p className="flex items-center gap-2 text-sm">
        <CircleCheck aria-hidden className="size-4 shrink-0 text-success" />
        {v.checkInMethod === "site" ? t.visit.atFacilityMatches : t.visit.cardMatches}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1 text-sm">
      {v.flags.map((f) => (
        <p key={f.code} className="flex items-start gap-2">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
          {terms.visitFlag[f.code]}
        </p>
      ))}
      <p className="pl-6 text-base-content/70">{t.visit.supervisorReviews}</p>
    </div>
  );
}

/** The steps from the client's plan, to follow during the visit. */
