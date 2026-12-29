"use client";

import { Progress } from "@wizeworks/silicaui-react";
import { BoardFigure } from "@tendline/ui/today-board";
import { useWords } from "@/components/lang";
import { useMinutes } from "@/lib/use-minutes";

/** The time since check-in, large, with who it is and what is booked: "42 min", "Theo G.", "of 2 h booked". */
export function SoFar({ minutes, booked, name }: { minutes: number; booked: number; name: string }) {
  const { t, f } = useWords();
  const now = useMinutes(minutes);
  return (
    <div role="timer" aria-label={t.visit.sinceCheckIn(now)}>
      <BoardFigure size="md" value={f.duration(now)}>
        <span className="font-semibold text-base-content">{name}</span>
        <br />
        {t.home.ofBooked(f.duration(booked))}
      </BoardFigure>
    </div>
  );
}

/** The same as a bar, full once the booked time is used. */
export function SoFarBar({ minutes, booked }: { minutes: number; booked: number }) {
  const { t, f } = useWords();
  const now = useMinutes(minutes);
  return <Progress color="primary" size="sm" value={Math.min(now, booked)} max={booked} aria-label={t.home.soFar(f.duration(now), f.duration(booked))} />;
}

/** VISIT-01 (D-173): the minutes until the person leaves, or until the visit starts when no drive is known. It counts down by itself. */
export function MinutesLeft({ minutes, drive }: { minutes: number; drive: string | undefined }) {
  const m = useWords().t.board.mine;
  const left = minutes - useMinutes(0);
  if (left <= 0) return <BoardFigure size="md" value={drive ? m.leaveNow : m.startsNow}>{drive}</BoardFigure>;
  return (
    <BoardFigure value={left}>
      {drive ? m.minutes(left) : m.startsIn(left)}
      {drive && (
        <>
          <br />
          {drive}
        </>
      )}
    </BoardFigure>
  );
}
