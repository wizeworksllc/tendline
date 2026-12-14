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

/** On time or early against the booking; late reads as Today says it (VISIT-01): "Late · was due 8:30 AM". */
export function TimeLine({ mine }: { mine: MyVisit }) {
  const { t, f } = useWords();
  const off = mine.minutesFromStart;
  const booked = f.clock(mine.visit.scheduledStart.time);
  const onTime = Math.abs(off) <= mine.limits.scheduleWindowMinutes;
  if (mine.visit.late || (!onTime && off > 0)) return <LateLine text={t.home.late(booked)} />;
  return (
    <p className="flex items-start gap-2">
      {onTime ? <Clock aria-hidden className="mt-0.5 size-4 shrink-0 text-success" /> : <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />}
      {onTime ? t.checkin.time.onTime(booked) : t.checkin.time.early(f.duration(-off), booked)}
    </p>
  );
}
