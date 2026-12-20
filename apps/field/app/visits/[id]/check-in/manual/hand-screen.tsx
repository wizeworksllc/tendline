"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { MyVisit } from "@tendline/contracts";
import { ActionFooter } from "@/components/action-footer";
import { PAGE } from "@/components/app-bar";
import { useWords } from "@/components/lang";
import { usePlace } from "@/lib/use-place";
import { HAND_FORM, HandForm } from "../hand-form";
import { BeforeCheckIn, CheckInButton, Problem } from "../parts";
import { useCheckIn } from "../use-check-in";

/** The clock on the phone, "15:27"; null until the page has loaded, because the server's clock is another one. */
function useClock(): string | null {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date().toTimeString().slice(0, 5));
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** VISIT-05: the check-in by hand as its own screen, on a phone or tablet. On a computer it opens beside the checks on the scan screen. */
export function HandScreen({ mine, calls }: { mine: MyVisit; calls: ReactNode }) {
  const { t, f } = useWords();
  const now = useClock();
  const place = usePlace();
  const { step, error, done, send } = useCheckIn(mine.visit, place);
  return (
    <>
      <main className={`${PAGE} flex flex-col gap-4 pb-40 md:grid md:grid-cols-2 md:items-start md:gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:pb-12`}>
        <div className="flex min-w-0 flex-col gap-4">
          <HandForm send={send} />
          <Problem text={error} />
        </div>
        <div className="flex min-w-0 flex-col gap-4 md:gap-5">
          <BeforeCheckIn mine={mine} place={place} />
          {calls}
        </div>
      </main>
      <ActionFooter>
        <p className="text-sm text-secondary max-md:hidden">{t.checkin.site.once}</p>
        <p className="min-h-5 text-center text-sm text-secondary tabular-nums md:hidden">{now && f.label(f.dayTime({ day: "", time: now }, ""))}</p>
        <CheckInButton step={step} done={done} type="submit" form={HAND_FORM} />
      </ActionFooter>
    </>
  );
}
