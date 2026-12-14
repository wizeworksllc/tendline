"use client";

import { PAGE } from "@/components/app-bar";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AlertContent, AlertDescription, Button, Card, CardBody } from "@wizeworks/silicaui-react";
import type { MyVisit } from "@tendline/contracts";
import { AlertTriangle, Building2, CircleAlert } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { useWords } from "@/components/lang";
import { clientName } from "@/lib/format";
import { locate, type Located } from "@/lib/geo";
import { openOutbox, sendOrQueue } from "@/lib/send-or-queue";
import { checkIn } from "../actions";
import { PlaceLine, TimeLine } from "./lines";

type Step = "idle" | "locating" | "sending";

/**
 * VISIT-10: a visit at a facility needs no card. The phone's location is read
 * once, now, and the server checks it against the facility's address.
 */
export function SiteCheckIn({ mine, facility }: { mine: MyVisit; facility: string }) {
  const v = mine.visit;
  const { t, f } = useWords();
  const router = useRouter();
  const place = useRef<Promise<Located> | null>(null);
  const [located, setLocated] = useState<Located | null>(null);
  const [step, setStep] = useState<Step>("idle");
  const [error, setError] = useState<string | null>(null);

  const findPlace = useCallback(() => {
    setLocated(null);
    place.current = locate().then((l) => (setLocated(l), l));
  }, []);

  useEffect(findPlace, [findPlace]);

  async function submit() {
    setError(null);
    setStep("locating");
    const where = await (place.current ?? locate());
    setStep("sending");
    const body = { method: "site" as const, point: where.point, deviceTime: new Date().toISOString() };
    const sent = await sendOrQueue(() => checkIn(v.id, body), "check_in", v.id, body, { client: clientName(v.client), what: t.checkin.outboxWhat });
    if (sent.queued) return openOutbox();
    const result = sent.result ?? { error: t.outbox.failed };
    if (result.error !== null) {
      setError(result.error);
      setStep("idle");
      return;
    }
    router.replace(`/visits/${v.id}`);
  }

  return (
    <>
      <main className={`${PAGE} flex max-w-2xl flex-col gap-4 pb-36 md:gap-5 lg:pb-12`}>
        <Card>
          <CardBody className="gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-xl font-semibold">{clientName(v.client)}</span>
              <span className="text-sm text-secondary">
                {v.service.name} · {t.checkin.bookedFor(f.clock(v.scheduledStart.time))}
              </span>
            </div>
            <p className="flex items-start gap-2 text-sm">
              <Building2 aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>
                {t.checkin.site.at} <span className="font-semibold">{facility}</span>. {t.checkin.site.text}
              </span>
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="gap-2.5 text-sm">
            <PlaceLine located={located} limit={mine.limits.gpsAccuracyMeters} onRetry={findPlace} />
            <TimeLine mine={mine} />
            {!mine.addressOnMap && (
              <p className="flex items-start gap-2">
                <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
                {t.checkin.site.notOnMap}
              </p>
            )}
          </CardBody>
        </Card>

        {error && (
          <Alert color="error" variant="soft" role="alert">
            <CircleAlert aria-hidden />
            <AlertContent>
              <AlertDescription>{error}</AlertDescription>
            </AlertContent>
          </Alert>
        )}
      </main>

      <ActionFooter>
        <Button color="primary" size="lg" className="w-full md:w-auto md:px-8" onClick={submit} disabled={step !== "idle"}>
          {step === "locating" ? t.checkin.findingLocation : step === "sending" ? t.checkin.checkingIn : t.checkin.site.checkInAt(facility)}
        </Button>
      </ActionFooter>
    </>
  );
}
