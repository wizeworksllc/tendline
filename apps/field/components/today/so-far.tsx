"use client";

import { Progress } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";
import { useMinutes } from "@/lib/use-minutes";

/** The time since check-in, large, over what is booked: "42 min", "of 2 h booked". */
export function SoFar({ minutes, booked }: { minutes: number; booked: number }) {
  const { t, f } = useWords();
  const now = useMinutes(minutes);
  return (
    <div className="flex shrink-0 flex-col @xl:items-end">
      <span className="text-xl font-semibold tabular-nums" role="timer" aria-label={t.visit.sinceCheckIn(now)}>
        {f.duration(now)}
      </span>
      <span className="text-sm text-secondary">{t.home.ofBooked(f.duration(booked))}</span>
    </div>
  );
}

/** The same as a bar, full once the booked time is used. */
export function SoFarBar({ minutes, booked }: { minutes: number; booked: number }) {
  const { t, f } = useWords();
  const now = useMinutes(minutes);
  return <Progress color="primary" size="sm" value={Math.min(now, booked)} max={booked} aria-label={t.home.soFar(f.duration(now), f.duration(booked))} />;
}
