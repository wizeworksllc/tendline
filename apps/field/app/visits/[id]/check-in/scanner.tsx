"use client";

import { PAGE } from "@/components/app-bar";
import jsQR from "jsqr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AlertContent, AlertDescription, Button, Card, CardBody } from "@wizeworks/silicaui-react";
import type { MyVisit } from "@tendline/contracts";
import { AlertTriangle, CameraOff, CircleAlert, CircleCheck, Clock, MapPin } from "@tendline/ui/icons";
import { startCamera, type CameraProblem } from "@/lib/camera";
import { tokenFrom } from "@/lib/card";
import { useWords } from "@/components/lang";
import { clientName } from "@/lib/format";
import { locate, type Located } from "@/lib/geo";
import { openOutbox, sendOrQueue } from "@/lib/send-or-queue";
import { QrImage } from "@tendline/ui/qr-image";
import { checkIn } from "../actions";
import { ManualForm } from "./manual/manual-form";

type Camera = "starting" | "on" | CameraProblem;
/** The four corners of the frame the code is held inside. */
const CORNERS = [ // slop-ok: CSS classes for the frame drawing, not values or words
  "top-0 left-0 rounded-tl-field border-t-3 border-l-3",
  "top-0 right-0 rounded-tr-field border-t-3 border-r-3",
  "bottom-0 left-0 rounded-bl-field border-b-3 border-l-3",
  "right-0 bottom-0 rounded-br-field border-r-3 border-b-3",
];
/** How often a camera frame is read for a code. */
const READ_EVERY_MS = 150;

/**
 * VISIT-02: point the camera at the client's card. The code holds a token
 * only; the server matches it to the client. Location is read once, now.
 */
export function Scanner({ mine }: { mine: MyVisit }) {
  const v = mine.visit;
  const { t } = useWords();
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const reading = useRef(true);
  const place = useRef<Promise<Located> | null>(null);
  const [camera, setCamera] = useState<Camera>("starting");
  // Read after the page loads: the server does not know which address the phone should open.
  const [origin, setOrigin] = useState<string | null>(null);
  useEffect(() => setOrigin(window.location.origin), []);
  /** Goes up by one when the person asks to try the camera again. */
  const [attempt, setAttempt] = useState(0);
  // VISIT-05: from 1024 px the by-hand form opens beside the camera.
  const [byHand, setByHand] = useState(false);
  const [located, setLocated] = useState<Located | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const findPlace = useCallback(() => {
    setLocated(null);
    place.current = locate().then((l) => (setLocated(l), l));
  }, []);

  const send = useCallback(
    async (token: string) => {
      reading.current = false;
      setBusy(true);
      setError(null);
      const where = await (place.current ?? locate());
      const body = { method: "qr" as const, token, point: where.point, deviceTime: new Date().toISOString() };
      const sent = await sendOrQueue(() => checkIn(v.id, body), "check_in", v.id, body, { client: clientName(v.client), what: t.checkin.outboxWhat });
      if (sent.queued) return openOutbox();
      const result = sent.result;
      if (result.error !== null) {
        setError(result.error);
        setBusy(false);
        reading.current = true;
        return;
      }
      router.replace(`/visits/${v.id}`);
    },
    [router, v.id, t.checkin.outboxWhat],
  );
  const notACard = t.checkin.scanner.notACard;

  useEffect(findPlace, [findPlace]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    let lastBad = "";

    const read = () => {
      const el = video.current;
      if (stopped || !el) return;
      if (reading.current && el.readyState >= el.HAVE_ENOUGH_DATA) {
        const c = (canvas.current ??= document.createElement("canvas"));
        const scale = Math.min(1, 640 / el.videoWidth);
        c.width = Math.round(el.videoWidth * scale);
        c.height = Math.round(el.videoHeight * scale);
        const ctx = c.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(el, 0, 0, c.width, c.height);
        const code = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: "dontInvert" });
        if (code?.data) {
          const token = tokenFrom(code.data);
          if (token) void send(token);
          else if (code.data !== lastBad) {
            lastBad = code.data;
            setError(notACard);
          }
        }
      }
      timer = setTimeout(read, READ_EVERY_MS);
    };

    (async () => {
      setCamera("starting");
      const started = await startCamera();
      if ("problem" in started) return void (stopped || setCamera(started.problem));
      stream = started.stream;
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      try {
        const el = video.current!;
        el.srcObject = stream;
        await el.play();
        setCamera("on");
        read();
      } catch {
        setCamera("busy");
      }
    })();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [send, notACard, attempt]);

  return (
    <main className={`${PAGE} flex flex-col gap-4 pb-8 lg:pb-12`}>
      {/* A phone reads one column. From 768 px the camera is on the left and the rest beside it. */}
      <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:items-start md:gap-6 lg:grid-cols-[minmax(0,32rem)_minmax(0,1fr)]">
      <div className="relative order-2 aspect-square w-full overflow-hidden rounded-box bg-neutral text-neutral-content md:col-start-1 md:row-start-1">
        <video ref={video} muted playsInline aria-label={t.checkin.scanner.cameraView} className={camera === "on" ? "size-full object-cover" : "hidden"} />
        {camera === "on" && (
          <div aria-hidden className="absolute inset-[18%]">
            {CORNERS.map((c) => (
              <span key={c} className={`absolute size-9 border-neutral-content ${c}`} />
            ))}
          </div>
        )}
        {camera !== "on" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
            {camera === "starting" ? (
              <>
                <span className="loading loading-spinner loading-lg" aria-hidden />
                <p className="max-w-64 text-sm">{t.checkin.scanner.cameraStarting}</p>
              </>
            ) : (
              <>
                <CameraOff aria-hidden className="size-8" />
                <p className="max-w-64 text-sm">{t.checkin.scanner.cameraOff[camera]}</p>
                {camera !== "none" && camera !== "unsupported" && (
                  <Button onClick={() => setAttempt((n) => n + 1)} className="min-h-11">
                    {t.checkin.scanner.tryCamera}
                  </Button>
                )}
              </>
            )}
          </div>
        )}
        <p className="absolute inset-x-0 bottom-3 text-center text-sm" aria-live="polite">
          {busy ? t.checkin.checkingIn : camera === "on" ? t.checkin.scanner.holdInFrame : ""}
        </p>
      </div>

      {/* Beside the camera from 768 px. On a phone these sit around it, in the order the numbers give. */}
      <div className="contents md:col-start-2 md:row-start-1 md:flex md:flex-col md:gap-4 lg:gap-6">
      <div className="order-1 flex flex-col gap-0.5">
        <p className="text-lg font-semibold">{t.checkin.scanner.scanCard(v.client.firstName)}</p>
        <p className="text-sm text-base-content/70">{t.checkin.scanner.cardText}</p>
      </div>

      <Card className="order-3">
        <CardBody className="gap-2.5 py-3 text-sm">
          <PlaceLine located={located} limit={mine.limits.gpsAccuracyMeters} onRetry={findPlace} />
          <TimeLine mine={mine} />
          {!mine.addressOnMap && (
            <p className="flex items-start gap-2">
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
              {t.checkin.scanner.notOnMap}
            </p>
          )}
        </CardBody>
      </Card>

      {error && (
        <Alert color="error" variant="soft" role="alert" className="order-4">
          <CircleAlert aria-hidden />
          <AlertContent>
            <AlertDescription>{error}</AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {/* A laptop seldom has a camera to scan with: this opens the same check-in on the phone.
          The code holds this app's address and the visit's ID, nothing about the client. */}
      {camera !== "on" && camera !== "starting" && origin && (
        <Card className="order-6 hidden lg:flex">
          <CardBody className="flex-row items-center gap-4 py-3">
            <QrImage value={`${origin}/visits/${v.id}/check-in`} label={t.checkin.scanner.onPhoneLabel} size={112} className="shrink-0 rounded-field" />
            <span className="flex flex-col gap-1">
              <span className="font-semibold">{t.checkin.scanner.onPhone}</span>
              <span className="text-sm text-base-content/70">{t.checkin.scanner.onPhoneText}</span>
            </span>
          </CardBody>
        </Card>
      )}

      {/* A phone or tablet opens the form as its own screen. From 1024 px it opens beside the camera. */}
      <Button render={<Link href={`/visits/${v.id}/check-in/manual`} />} size="lg" className="order-5 h-auto min-h-12 w-full py-2 text-center whitespace-normal md:w-auto md:self-start lg:hidden">
        {t.checkin.scanner.byHand}
      </Button>
      {!byHand && (
        <Button size="lg" onClick={() => setByHand(true)} className="order-5 hidden h-auto min-h-12 py-2 whitespace-normal lg:inline-flex lg:self-start">
          {t.checkin.scanner.byHand}
        </Button>
      )}
      {byHand && (
        <div className="order-5 hidden lg:block">
          <ManualForm mine={mine} variant="panel" />
        </div>
      )}
      </div>
      </div>
    </main>
  );
}

/** `what`, `who` and `act` default to the visit's words; the session screen passes its own. */
export function PlaceLine({ located, limit, onRetry, ...say }: { located: Located | null; limit: number; onRetry: () => void; what?: string; who?: string; act?: string }) {
  const { t, f } = useWords();
  const w = t.checkin.place;
  const what = say.what ?? w.what;
  const who = say.who ?? w.who;
  const act = say.act ?? w.act;
  if (!located) {
    return (
      <p className="flex items-center gap-2 text-base-content/70">
        <MapPin aria-hidden className="size-4 shrink-0" />
        {t.checkin.findingLocation}
      </p>
    );
  }
  if (located.point) {
    const rough = located.point.accuracyMeters > limit;
    const Icon = rough ? AlertTriangle : CircleCheck;
    return (
      <p className="flex items-start gap-2">
        <Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${rough ? "text-warning" : "text-success"}`} />
        {rough
          ? w.rough(f.number(located.point.accuracyMeters))
          : w.found(f.number(located.point.accuracyMeters))}
      </p>
    );
  }
  return (
    <div className="flex items-start gap-2">
      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
      <span className="flex flex-1 flex-col gap-1">
        {located.why === "blocked"
          ? w.blocked(act, who, what)
          : w.notFound(act, who, what)}
        <Button size="sm" variant="link" className="-my-2.5 h-auto min-h-11 self-start px-0" onClick={onRetry}>
          {w.tryAgain}
        </Button>
      </span>
    </div>
  );
}

export function TimeLine({ mine }: { mine: MyVisit }) {
  const { t, f } = useWords();
  const off = mine.minutesFromStart;
  const booked = f.clock(mine.visit.scheduledStart.time);
  const onTime = Math.abs(off) <= mine.limits.scheduleWindowMinutes;
  return (
    <p className="flex items-start gap-2">
      {onTime ? <Clock aria-hidden className="mt-0.5 size-4 shrink-0 text-success" /> : <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />}
      {onTime ? t.checkin.time.onTime(booked) : off < 0 ? t.checkin.time.early(f.duration(-off), booked) : t.checkin.time.late(f.duration(off), booked)}
    </p>
  );
}
