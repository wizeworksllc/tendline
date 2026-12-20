"use client";

import type { ReactNode } from "react";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { MyVisit } from "@tendline/contracts";
import { Building2 } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { PAGE } from "@/components/app-bar";
import { useWords } from "@/components/lang";
import { usePlace } from "@/lib/use-place";
import { BeforeCheckIn, CheckInButton, Problem } from "./parts";
import { useCheckIn } from "./use-check-in";

/**
 * VISIT-10: a visit at a facility needs no card. The phone's location is read
 * once, now, and the server checks it against the facility's address.
 */
export function SiteCheckIn({ mine, facility, side }: { mine: MyVisit; facility: string; side: ReactNode }) {
  const { t } = useWords();
  const w = t.checkin.site;
  const place = usePlace();
  const { step, error, done, send } = useCheckIn(mine.visit, place);
  return (
    <>
      <main className={`${PAGE} flex flex-col gap-4 pb-40 md:grid md:grid-cols-2 md:items-start md:gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:pb-12`}>
        <div className="flex min-w-0 flex-col gap-4 md:gap-5">
          <Card>
            <CardBody className="flex-row items-start gap-4">
              <span className="rounded-box bg-primary/10 p-3 text-primary">
                <Building2 aria-hidden className="size-6" />
              </span>
              <span className="flex min-w-0 flex-col">
                <Heading level={2} size={6}>{w.title}</Heading>
                <span className="text-secondary">{w.text(facility)}</span>
              </span>
            </CardBody>
          </Card>
          <BeforeCheckIn mine={mine} place={place} />
          <Problem text={error} />
        </div>
        <div className="flex min-w-0 flex-col gap-4 md:gap-5">{side}</div>
      </main>
      <ActionFooter>
        <p className="text-sm text-secondary max-md:text-center">{w.once}</p>
        <CheckInButton step={step} done={done} onClick={() => void send({ method: "site" }, t.checkin.outboxWhat)} />
      </ActionFooter>
    </>
  );
}
