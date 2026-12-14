"use client";

// The lines every check-in screen shares: where the phone is, the time against
// the booking, and the one retry button. The scan screen, the facility check-in,
// the check-in by hand and a facility session all use these, so they read the same.
import { Button } from "@wizeworks/silicaui-react";
import type { MyVisit } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, Clock, MapPin } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { LateLine } from "@/components/state-label";
import { placeState, type Located } from "@/lib/geo";
import { usePermission } from "@/lib/permission";

/** The one retry on the check-in screens, for the camera and the location alike: the plain small button. */
export function TryAgain({ onClick }: { onClick: () => void }) {
  const { t } = useWords();
  return (
    <Button size="sm" onClick={onClick} className="max-sm:min-h-11">
      {t.checkin.tryAgain}
    </Button>
  );
}

/** `what`, `who` and `act` default to the visit's words; the session screen passes its own. */
export function PlaceLine({ located, limit, onRetry, ...say }: { located: Located | null; limit: number; onRetry: () => void; what?: string; who?: string; act?: string }) {
  const { t, f } = useWords();
  const permission = usePermission("geolocation");
  const w = t.checkin.place;
  const what = say.what ?? w.what;
  const who = say.who ?? w.who;
  const act = say.act ?? w.act;
  const state = placeState(located, permission, limit);
  if (state === "finding" || state === "asking") {
    return (
      <div className="flex items-start gap-2 text-secondary">
        <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span className="flex flex-1 flex-col items-start gap-2">
          {state === "asking" ? w.asking(what) : t.checkin.findingLocation}
          {/* The browser's question was closed without an answer: asking again opens it again. */}
          {state === "asking" && located && <TryAgain onClick={onRetry} />}
        </span>
      </div>
    );
  }
  if (located?.point) {
    const rough = state === "rough";
    const Icon = rough ? AlertTriangle : CircleCheck;
    return (
      <p className="flex items-start gap-2">
        <Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${rough ? "text-warning" : "text-success"}`} />
        {rough ? w.rough(f.number(located.point.accuracyMeters)) : w.found(f.number(located.point.accuracyMeters))}
      </p>
    );
  }
  return (
    <div className="flex items-start gap-2">
      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
      <span className="flex flex-1 flex-col items-start gap-2">
        {state === "blocked" ? w.blocked(act, who, what) : w.notFound(act, who, what)}
        <TryAgain onClick={onRetry} />
      </span>
    </div>
  );
}

/** A visit's time against its booking. */
export function TimeLine({ mine }: { mine: MyVisit }) {
  const { f } = useWords();
  return <StartLine minutesFromStart={mine.minutesFromStart} booked={f.clock(mine.visit.scheduledStart.time)} windowMinutes={mine.limits.scheduleWindowMinutes} late={mine.visit.late} />;
}

/**
 * The time against the booking, the same on a visit and a facility session.
 * Before the start: how long until it starts ("Starts in 51 min"), a warning
 * when that is earlier than the agency's window. From the start to the end of
 * the window: on time. After it: late, as Today says it (VISIT-01).
 */
export function StartLine({ minutesFromStart: off, booked, windowMinutes, late }: { minutesFromStart: number; booked: string; windowMinutes: number; late?: boolean }) {
  const { t, f } = useWords();
  if (late || off > windowMinutes) return <LateLine text={t.home.late(booked)} />;
  if (off < 0) {
    const early = -off > windowMinutes;
    return (
      <p className="flex items-start gap-2">
        {early ? <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" /> : <Clock aria-hidden className="mt-0.5 size-4 shrink-0 text-secondary" />}
        {early ? t.checkin.time.early(f.duration(-off), booked) : t.checkin.time.startsIn(f.duration(-off))}
      </p>
    );
  }
  return (
    <p className="flex items-start gap-2">
      <Clock aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
      {t.checkin.time.onTime(booked)}
    </p>
  );
}
