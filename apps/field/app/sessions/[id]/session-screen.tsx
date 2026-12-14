"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AlertContent, AlertDescription, Button, Card, CardBody } from "@wizeworks/silicaui-react";
import type { MapTiles } from "@tendline/adapter-map";
import type { MySession } from "@tendline/contracts";
import { AlertTriangle, Building2, CircleAlert, CircleCheck, Clock, MapPin, PhoneCall } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { PAGE } from "@/components/app-bar";
import { useWords } from "@/components/lang";
import { PlaceMap } from "@/components/place-map";
import { LateLine } from "@/components/state-label";
import { locate, type Located } from "@/lib/geo";
import { openOutbox, sendOrQueue } from "@/lib/send-or-queue";
import { flagLine } from "@/lib/visit-flag";
import { PlaceLine, StartLine } from "../../visits/[id]/check-in/lines";
import { Elapsed } from "../../visits/[id]/elapsed";
import { sessionCheckIn, sessionCheckOut } from "./actions";

type Step = "idle" | "locating" | "sending";

/**
 * VISIT-10: one screen for the whole session. Booked: check in at the
 * facility, with no card. Under way: the time so far, and end it. Done: what
 * was recorded. The location is read once at each end.
 */
export function SessionScreen({ mine, tiles }: { mine: MySession; tiles: MapTiles | null }) {
  const s = mine.session;
  const { t, terms, f } = useWords();
  const router = useRouter();
  const place = useRef<Promise<Located> | null>(null);
  const [located, setLocated] = useState<Located | null>(null);
  const [step, setStep] = useState<Step>("idle");
  const [error, setError] = useState<string | null>(null);
  const live = s.status === "scheduled" || s.status === "in_progress";

  const findPlace = useCallback(() => {
    setLocated(null);
    place.current = locate().then((l) => (setLocated(l), l));
  }, []);

  useEffect(() => {
    if (live) findPlace();
  }, [live, findPlace]);

  async function submit() {
    setError(null);
    setStep("locating");
    const where = await (place.current ?? locate());
    setStep("sending");
    const body = { point: where.point, deviceTime: new Date().toISOString() };
    const starting = s.status === "scheduled";
    const sent = await sendOrQueue(
      () => (starting ? sessionCheckIn(s.id, body) : sessionCheckOut(s.id, body)),
      starting ? "session_check_in" : "session_check_out",
      s.id,
      body,
      { client: s.facility.name },
    );
    if (sent.queued) return openOutbox();
    const result = sent.result ?? { error: t.outbox.failed };
    if (result.error !== null) {
      setError(result.error);
      setStep("idle");
      return;
    }
    setStep("idle");
    router.refresh();
  }

  const what = `${terms.service[s.service]}${s.topic ? `: ${s.topic}` : ""}`;
  const booked = f.clock(s.scheduledStart.time);
  const p = mine.place;
  const address = `${p.addressLine}, ${[p.city, p.zip].filter(Boolean).join(" ")}`;

  return (
    <>
      {/* From a tablet the session and what the phone found sit side by side. */}
      <main className={`${PAGE} flex max-w-5xl flex-col gap-4 pb-36 md:grid md:grid-cols-2 md:items-start md:gap-5 lg:pb-12`}>
        <Card>
          <CardBody className="gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-xl font-semibold">{s.facility.name}</span>
                <span className="text-sm text-secondary">{what}</span>
              </div>
              {s.status === "in_progress" && mine.minutesSoFar !== null && <Elapsed minutes={mine.minutesSoFar} />}
            </div>
            <p className="flex items-center gap-2 text-sm text-secondary">
              <Clock aria-hidden className="size-4 shrink-0" />
              {t.session.booked(f.clockRange(s.scheduledStart.time, s.scheduledEnd.time), s.checkIn ? f.clock(s.checkIn.time) : null)}
            </p>
            {live && (
              <div className="flex items-start gap-2 text-sm">
                <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col items-start gap-2">
                  <span>
                    {p.addressLine}
                    <br />
                    {[p.city, p.zip].filter(Boolean).join(" ")}
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    {/* A facility is a business, not a client's home: its address may go to a map app. */}
                    <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm max-sm:min-h-11">
                      {t.session.directions}
                    </a>
                    {p.phone && (
                      <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} aria-label={t.session.callFacility(s.facility.name)} className="btn btn-sm btn-square max-sm:min-h-11 max-sm:min-w-11">
                        <PhoneCall aria-hidden />
                      </a>
                    )}
                  </span>
                </span>
              </div>
            )}
            {live && <PlaceMap tiles={tiles} point={mine.point} label={t.session.placeMap} />}
            {s.status === "scheduled" && (
              <p className="flex items-start gap-2 text-sm">
                <Building2 aria-hidden className="mt-0.5 size-4 shrink-0" />
                {t.session.noCard}
              </p>
            )}
          </CardBody>
        </Card>

        {live && (
          <Card>
            <CardBody className="gap-2.5 text-sm">
              <PlaceLine located={located} limit={mine.limits.gpsAccuracyMeters} onRetry={findPlace} what={t.session.place.what} who={t.session.place.who} act={s.status === "scheduled" ? t.session.place.checkIn : t.session.place.end} />
              {s.status === "scheduled" && <StartLine minutesFromStart={mine.minutesFromStart} booked={booked} windowMinutes={mine.limits.scheduleWindowMinutes} />}
              {!mine.addressOnMap && (
                <p className="flex items-start gap-2">
                  <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
                  {t.session.notOnMap}
                </p>
              )}
            </CardBody>
          </Card>
        )}

        {s.status !== "scheduled" && <Checks mine={mine} />}

        {error && (
          <Alert color="error" variant="soft" role="alert" className="md:col-span-2">
            <CircleAlert aria-hidden />
            <AlertContent>
              <AlertDescription>{error}</AlertDescription>
            </AlertContent>
          </Alert>
        )}
      </main>

      <ActionFooter>
        {live ? (
          <Button color="primary" size="lg" className="w-full md:w-auto md:px-8" onClick={submit} disabled={step !== "idle"}>
            {step === "locating" ? t.session.locating : step === "sending" ? (s.status === "scheduled" ? t.session.checkingIn : t.session.ending) : null}
            {step === "idle" && s.status === "scheduled" && (
              <>
                <MapPin aria-hidden />
                {t.session.checkIn}
              </>
            )}
            {step === "idle" && s.status === "in_progress" && t.session.endSession}
          </Button>
        ) : (
          <Button render={<Link href="/" />} size="lg" className="w-full md:w-auto md:px-8">
            {t.session.backToToday}
          </Button>
        )}
      </ActionFooter>
    </>
  );
}

/** What the checks found, after check-in. */
function Checks({ mine }: { mine: MySession }) {
  const s = mine.session;
  const w = useWords();
  const { t, f } = w;
  return (
    <Card>
      <CardBody className="gap-2 text-sm">
        {s.status === "done" && (
          <p className="flex items-center gap-2 font-semibold">
            <CircleCheck aria-hidden className="size-4 shrink-0 text-success" />
            {t.session.done(f.duration(s.minutes ?? 0), f.clock(s.checkOut!.time))}
          </p>
        )}
        {s.status === "cancelled" && <p>{t.session.cancelled(s.cancelReason)}</p>}
        {s.verification === "verified" && (
          <p className="flex items-center gap-2">
            <CircleCheck aria-hidden className="size-4 shrink-0 text-success" />
            {t.session.atFacility}
          </p>
        )}
        {s.flags.map((flag) =>
          // The same words as the visit screen: how far away, and late as on Today.
          flag.code === "OFF_SCHEDULE" && (flag.minutes ?? 0) > 0 ? (
            <LateLine key={flag.code} text={flagLine(flag, s.scheduledStart, w)} />
          ) : (
            <p key={flag.code} className="flex items-start gap-2">
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
              {flagLine(flag, s.scheduledStart, w)}
            </p>
          ),
        )}
        {s.flags.length > 0 && <p className="pl-6 text-secondary">{t.session.officeReviews}</p>}
      </CardBody>
    </Card>
  );
}
