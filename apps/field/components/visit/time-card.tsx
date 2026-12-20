"use client";

import type { ReactNode } from "react";
import { Card, CardBody, Progress } from "@wizeworks/silicaui-react";
import type { ServiceUnit } from "@tendline/contracts";
import { unitsFor } from "@tendline/domain";
import { useWords } from "@/components/lang";
import { useMinutes } from "@/lib/use-minutes";

/** The time since check-in over what is booked: "42 min of 2 h booked". `size` is the number's own. */
function SoFar({ now, booked, size }: { now: number; booked: number; size: string }) {
  const { t, f } = useWords();
  return (
    <span className="flex items-baseline gap-2">
      <span className={`${size} font-semibold whitespace-nowrap tabular-nums`} role="timer" aria-label={t.visit.sinceCheckIn(now)}>{f.duration(now)}</span>
      <span className="text-secondary max-md:text-sm">{t.home.ofBooked(f.duration(booked))}</span>
    </span>
  );
}

function Bar({ now, booked }: { now: number; booked: number }) {
  const { t, f } = useWords();
  return <Progress color="primary" size="sm" value={Math.min(now, booked)} max={Math.max(1, booked)} aria-label={t.home.soFar(f.duration(now), f.duration(booked))} />;
}

/**
 * VISIT-21: the time so far, large, with what is left of the booking; the facts
 * of the visit are its children. `bills`: at check-out, what it bills now in
 * the service's unit instead of what is left (VISIT-22).
 */
export function TimeCard({ minutes, booked, bills, children }: { minutes: number; booked: number; bills?: ServiceUnit; children: ReactNode }) {
  const { t, f } = useWords();
  const now = useMinutes(minutes);
  return (
    <Card>
      <CardBody className="gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <SoFar now={now} booked={booked} size="text-3xl" />
          <span className={`tabular-nums ${bills ? "font-semibold" : ""}`}>{bills ? t.checkout.billsIfNow(f.billed(unitsFor(now, bills), bills)) : now <= booked ? t.visit.timeLeft(f.duration(booked - now)) : t.visit.timeOver(f.duration(now - booked))}</span>
        </div>
        <Bar now={now} booked={booked} />
        {children}
      </CardBody>
    </Card>
  );
}

/** The same on a phone, in the strip that stays above the tabs. */
export function TimeStrip({ minutes, booked, end }: { minutes: number; booked: number; end: string }) {
  const { t, f } = useWords();
  const now = useMinutes(minutes);
  return (
    <div className="flex flex-col gap-2 px-4 pt-3 pb-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <SoFar now={now} booked={booked} size="text-2xl" />
        <span className="text-sm whitespace-nowrap text-secondary">{t.visit.until(f.clock(end))}</span>
      </div>
      <Bar now={now} booked={booked} />
    </div>
  );
}
