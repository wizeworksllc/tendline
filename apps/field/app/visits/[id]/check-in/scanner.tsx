"use client";

import jsQR from "jsqr";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Badge, Button, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { MyVisit } from "@tendline/contracts";
import { Camera as CameraIcon, CameraOff, Check, Pencil, QrCode } from "@tendline/ui/icons";
import { QrImage } from "@tendline/ui/qr-image";
import { ActionFooter } from "@/components/action-footer";
import { PAGE } from "@/components/app-bar";
import { useWords } from "@/components/lang";
import { FOOTER_MAIN } from "@/components/visit/footer";
import { CAMERA_WAIT_MS, cameraView, problemOf, startCamera, type CameraProblem } from "@/lib/camera";
import { tokenFrom } from "@/lib/card";
import { usePermission } from "@/lib/permission";
import { usePlace } from "@/lib/use-place";
import { HAND_FORM, HandForm } from "./hand-form";
import { BeforeCheckIn, CheckInButton, Problem, TryAgain } from "./parts";
import { useCheckIn } from "./use-check-in";

type Camera = "starting" | "on" | CameraProblem;
/** The four corners of the frame the code is held inside. */
const CORNERS = [ // slop-ok: CSS classes for the frame drawing, not values or words
  "top-0 left-0 rounded-tl-box border-t-6 border-l-6",
  "top-0 right-0 rounded-tr-box border-t-6 border-r-6",
  "bottom-0 left-0 rounded-bl-box border-b-6 border-l-6",
  "right-0 bottom-0 rounded-br-box border-r-6 border-b-6",
];
/** How often a camera frame is read for a code. */
const READ_EVERY_MS = 150;

/**
 * VISIT-02, VISIT-22: point the camera at the visit code in the client's binder. It holds a
 * token only; the server matches it to the client. Location is read once, now.
 * The footer has the way in without the code (VISIT-05): its own screen on a
 * phone or tablet, in place of the camera from 1024 px.
 */
export function Scanner({ mine, calls }: { mine: MyVisit; calls: ReactNode }) {
  const v = mine.visit;
  const { t, f } = useWords();
  const w = t.checkin.scanner;
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const reading = useRef(true);
  const [camera, setCamera] = useState<Camera>("starting");
  /** The camera took longer than CAMERA_WAIT_MS with the browser not asking. */
  const [waitedOut, setWaitedOut] = useState(false);
  const permission = usePermission("camera");
  const view = cameraView(camera, permission, waitedOut);
  const problem = view === "on" || view === "starting" || view === "asking" ? null : view;
  // Read after the page loads: the server does not know which address the phone should open.
  const [origin, setOrigin] = useState<string | null>(null);
  useEffect(() => setOrigin(window.location.origin), []);
  /** Goes up by one when the person asks to try the camera again. */
  const [attempt, setAttempt] = useState(0);
  const [byHand, setByHand] = useState(false);
  const place = usePlace();
  const { step, error, setError, done, send: checkIn } = useCheckIn(v, place);

  const what = t.checkin.outboxWhat;
  const send = useCallback(
    async (token: string) => {
      reading.current = false;
      if (!(await checkIn({ method: "qr", token }, what))) reading.current = true;
    },
    [checkIn, what],
  );
  const notACard = w.notACard;
  // No scan while the form is open on a computer: the code could check in under it.
  useEffect(() => {
    reading.current = !byHand;
  }, [byHand]);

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

    setWaitedOut(false);
    // The camera never spins for ever: past the wait, the screen says it hasn't started (cameraView).
    const wait = setTimeout(() => setWaitedOut(true), CAMERA_WAIT_MS);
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
      } catch (e) {
        if (!stopped) setCamera(problemOf(e));
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(wait);
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [send, setError, notACard, attempt]);

  return (
    <>
      {/* A phone reads one column, with the camera on the page itself. From 768 px it is a card with the checks beside it. */}
      <main className={`${PAGE} flex flex-col gap-4 pb-40 md:grid md:grid-cols-2 md:items-start md:gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:pb-12`}>
        <div className="flex min-w-0 flex-col gap-4">
          <Card className={`max-md:border-0 max-md:bg-transparent max-md:shadow-none ${byHand ? "lg:hidden" : ""}`}>
            <CardBody className="gap-3 max-md:p-0">
              <div className="flex flex-col">
                <Heading level={2} size={6}>{w.scanCard(v.client.firstName)}</Heading>
                <p className="text-sm text-secondary">{w.cardText}</p>
              </div>
              <div className="relative h-85 max-h-[45dvh] w-full overflow-hidden rounded-box bg-neutral text-neutral-content md:h-88 md:max-h-none lg:h-120">
                <video ref={video} muted playsInline aria-label={w.cameraView} className={view === "on" ? "size-full object-cover" : "hidden"} />
                {view === "on" && !done && (
                  <>
                    {/* The frame, with everything outside it dimmed by one large shadow. */}
                    {/* slop-ok: a flat, see-through dim with no blur, so the eye goes to the frame (D-95) */}
                    <div aria-hidden className="absolute top-[47%] left-1/2 aspect-square h-[56%] -translate-1/2 rounded-box shadow-[0_0_0_100vmax] shadow-neutral/50">
                      {CORNERS.map((c) => (
                        <span key={c} className={`absolute size-12 border-primary ${c}`} />
                      ))}
                    </div>
                    <div aria-live="polite" className="absolute inset-x-3 bottom-3 flex justify-center">
                      <Badge color="neutral">{step === "idle" ? w.holdInFrame : t.checkin.checkingIn}</Badge>
                    </div>
                  </>
                )}
                {view !== "on" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center" aria-live="polite">
                    {problem ? (
                      <>
                        <CameraOff aria-hidden className="size-8" />
                        <p className="text-lg font-semibold">{w.cameraOff[problem].title}</p>
                        <p className="max-w-72 text-sm">{w.cameraOff[problem].text}</p>
                        {problem !== "none" && problem !== "unsupported" && <TryAgain onClick={() => setAttempt((n) => n + 1)} />}
                      </>
                    ) : view === "starting" ? (
                      <>
                        <span className="loading loading-spinner loading-lg" aria-hidden />
                        <p className="max-w-64 text-sm">{w.cameraStarting}</p>
                      </>
                    ) : (
                      <>
                        <CameraIcon aria-hidden className="size-8" />
                        <p className="max-w-64 text-sm">{w.cameraAsking}</p>
                      </>
                    )}
                  </div>
                )}
                {done && (
                  <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-success p-6 text-center text-success-content">
                    <span className="rounded-full bg-base-100 p-4 text-success">
                      <Check aria-hidden className="size-10" />
                    </span>
                    <p className="text-2xl font-semibold">{w.checkedIn(f.clock(done))}</p>
                    <p className="text-sm">{w.opening}</p>
                  </div>
                )}
              </div>
            </CardBody>
          </Card>
          {byHand && (
            <div className="max-lg:hidden">
              <HandForm
                send={checkIn}
                action={
                  <Button type="button" onClick={() => setByHand(false)}>
                    <QrCode aria-hidden />
                    {w.scanInstead}
                  </Button>
                }
              />
            </div>
          )}
          <Problem text={error} />
        </div>

        <div className="flex min-w-0 flex-col gap-4 md:gap-5">
          <BeforeCheckIn mine={mine} place={place} />
          {/* A computer seldom has a camera to scan with: this opens the same check-in on the phone.
              The code holds this app's address and the visit's ID, nothing about the client. */}
          {origin && (
            <Card className="max-lg:hidden">
              <CardBody className="flex-row items-center gap-4">
                <QrImage value={`${origin}/visits/${v.id}/check-in`} label={w.onPhoneLabel} size={112} className="shrink-0 rounded-field" />
                <span className="flex min-w-0 flex-col gap-1">
                  <Heading level={2} size={6}>{w.onPhone}</Heading>
                  <span className="text-sm text-secondary">{w.onPhoneText}</span>
                </span>
              </CardBody>
            </Card>
          )}
          {calls}
        </div>
      </main>

      {!done && (
        <ActionFooter>
          <p className="text-sm text-secondary max-md:text-center">
            <span className={byHand ? "lg:hidden" : ""}>{problem ? w.cameraIsOff : w.cantScan}</span>
            {byHand && <span className="max-lg:hidden">{t.checkin.site.once}</span>}
          </p>
          {/* A link to its own screen on a phone or tablet; from 1024 px the form opens in place of the camera. Only one shows. */}
          <Button render={<Link href={`/visits/${v.id}/check-in/manual`} />} size="lg" color={problem ? "primary" : undefined} className={`${FOOTER_MAIN} lg:hidden`}>
            <Pencil aria-hidden />
            {w.byHand}
          </Button>
          {byHand ? (
            <CheckInButton step={step} done={done} type="submit" form={HAND_FORM} className="max-lg:hidden" />
          ) : (
            <Button size="lg" color={problem ? "primary" : undefined} onClick={() => setByHand(true)} className={`${FOOTER_MAIN} max-lg:hidden`}>
              <Pencil aria-hidden />
              {w.byHand}
            </Button>
          )}
        </ActionFooter>
      )}
    </>
  );
}
