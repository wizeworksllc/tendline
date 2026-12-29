"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, CardBody } from "@wizeworks/silicaui-react";
import { facilityMapHref, type MapTiles } from "@tendline/adapter-map";
import type { MySession, PlaceCheck } from "@tendline/contracts";
import { visitCostWords } from "@tendline/i18n";
import { AlertTriangle, Building2, CircleCheck, Clock, MapPin, PhoneCall } from "@tendline/ui/icons";
import { SidePanelBody, SidePanelFoot } from "@tendline/ui/side-panel";
import { SessionMiles } from "@tendline/ui/visit-costs";
import { ActionFooter } from "@/components/action-footer";
import { PAGE } from "@/components/app-bar";
import { CardHead } from "@/components/card-head";
import { useWords } from "@/components/lang";
import { PlaceMap } from "@/components/place-map";
import { cameFrom } from "@/components/service-logs/log-costs";
import { LateLine } from "@/components/state-label";
import { CheckCard } from "@/components/visit/check-rows";
import { FOOTER_MAIN } from "@/components/visit/footer";
import { placeRow, timeRow } from "@/lib/check-rows";
import { usePermission } from "@/lib/permission";
import { openOutbox, sendOrQueue } from "@/lib/send-or-queue";
import { useMinutes } from "@/lib/use-minutes";
import { usePlace, type Place } from "@/lib/use-place";
import { flagLine } from "@/lib/visit-flag";
import { Problem, TryAgain } from "../../visits/[id]/check-in/parts";
import { Elapsed } from "../../visits/[id]/elapsed";
import { sessionCheckIn, sessionCheckOut } from "./actions";

type Step = "idle" | "locating" | "sending";

/**
 * VISIT-10: one screen for the whole session. Booked: check in at the
 * facility, with no card. Under way: the time so far, and end it. Done: what
 * was recorded. The location is read once at each end. `panel`: in the side panel (D-152), before it starts and once it is done.
 */
export function SessionScreen({ mine, tiles, panel = false }: { mine: MySession; tiles: MapTiles | null; panel?: boolean }) {
  const s = mine.session;
  const { t, terms, f, lang } = useWords();
  const router = useRouter();
  const [step, setStep] = useState<Step>("idle");
  const [error, setError] = useState<string | null>(null);
  const live = s.status === "scheduled" || s.status === "in_progress";
  const place = usePlace(live);

  async function submit() {
    setError(null);
    setStep("locating");
    const where = await place.read();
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
  const p = mine.place;
  const address = `${p.addressLine}, ${[p.city, p.zip].filter(Boolean).join(" ")}`;

  const facts = (
      <>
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
                    <a href={facilityMapHref(address)} target="_blank" rel="noopener noreferrer" className="btn btn-sm max-sm:min-h-11">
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

        {mine.placeCheck && <Before mine={mine} check={mine.placeCheck} address={address} place={place} />}

        {s.status !== "scheduled" && <Checks mine={mine} />}

        {/* EXP-02, D-175: the miles we worked out may miss a detour, so the person who drove changes them here. */}
        {s.checkIn && s.status !== "cancelled" && (mine.milesPaid || Boolean(mine.trip?.claimedMiles)) && (
          <Card>
            <CardBody className="gap-3">
              <CardHead title={visitCostWords(lang).milesLabel} />
              <SessionMiles id={s.id} session={{ ...mine, flags: s.flags }} lang={lang} from={cameFrom(mine.trip)} onChanged={() => router.refresh()} />
            </CardBody>
          </Card>
        )}

        <Problem text={error} className="md:col-span-2" />
      </>
  );
  const main = live && (

          <Button color="primary" {...(panel ? {} : { size: "lg" as const, className: FOOTER_MAIN })} onClick={submit} disabled={step !== "idle"}>
            {step === "locating" ? t.session.locating : step === "sending" ? (s.status === "scheduled" ? t.session.checkingIn : t.session.ending) : null}
            {step === "idle" && s.status === "scheduled" && (
              <>
                <MapPin aria-hidden />
                {t.session.checkIn}
              </>
            )}
            {step === "idle" && s.status === "in_progress" && t.session.endSession}
          </Button>
  );
  if (panel) {
    return (
      <>
        <SidePanelBody>{facts}</SidePanelBody>
        {main && <SidePanelFoot>{main}</SidePanelFoot>}
      </>
    );
  }
  return (
    <>
      {/* From a tablet the session and what the phone found sit side by side. */}
      <main className={`${PAGE} flex flex-col gap-page pb-36 md:grid md:grid-cols-2 md:items-start lg:pb-12`}>{facts}</main>
      <ActionFooter>{main}</ActionFooter>
    </>
  );
}

/** VISIT-22: what the phone can tell before the session starts or ends, in the same rows as a visit's check-in. */
function Before({ mine, check, address, place }: { mine: MySession; check: PlaceCheck; address: string; place: Place }) {
  const words = useWords();
  const { t } = words;
  const permission = usePermission("geolocation");
  const minutesFromStart = useMinutes(mine.minutesFromStart);
  const starting = mine.session.status === "scheduled";
  const w = t.checkin.before;
  const say = { act: starting ? t.session.place.checkIn : t.session.place.end, who: t.session.place.who, what: t.session.place.what };
  const rows = [
    placeRow({ located: place.located, permission, check, accuracyLimit: mine.limits.gpsAccuracyMeters, address, say }, words),
    ...(starting ? [timeRow({ minutesFromStart, booked: mine.session.scheduledStart, windowMinutes: mine.limits.scheduleWindowMinutes }, words)] : []),
  ];
  return <CheckCard title={starting ? w.title : w.endTitle} rows={rows} words={{ pass: w.ready, review: w.review }} retry={<TryAgain onClick={place.again} />} />;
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
