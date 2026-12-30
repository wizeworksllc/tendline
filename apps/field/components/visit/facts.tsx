import { CardBody, Card } from "@wizeworks/silicaui-react";
import type { MyVisit } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, Clock, Hourglass } from "@tendline/ui/icons";
import { CardHead } from "@/components/card-head";
import { LateLine, StateLabel } from "@/components/state-label";
import { Fact } from "@/components/fact";
import type { Words } from "@/components/today/next-card";
import { flagLine } from "@/lib/visit-flag";

/** Facts side by side where there is room, one under the other where there is not. */
export const FACTS = "flex flex-col gap-2 @xl:flex-row @xl:flex-wrap @xl:gap-x-7";

/** The units left on the visit's authorization, or a red badge with what to do. */
export function UnitsFact({ mine, words: { t, f } }: { mine: MyVisit; words: Words }) {
  if (mine.unitsLeft > 0) return <Fact icon={<Hourglass aria-hidden />}>{(mine.unitsPeriod === "month" ? t.home.unitsLeftMonth : t.home.unitsLeft)(f.units(mine.unitsLeft, mine.visit.service.unit))}</Fact>;
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm">
      <StateLabel text={t.home.noUnits} tone="error" />
      {mine.visit.status === "scheduled" && t.home.noUnitsText}
    </span>
  );
}

/** How the checks went: passed, or each thing the supervisor will look at, with the number behind it. */
export function Checks({ mine: { visit: v }, words }: { mine: MyVisit; words: Words }) {
  const { t } = words;
  if (!v.flags.length) {
    return v.checkIn && <Fact icon={<CircleCheck aria-hidden className="text-success" />}>{v.checkInMethod === "site" ? t.visit.atFacilityMatches : t.visit.cardMatches}</Fact>;
  }
  return (
    <div className="flex basis-full flex-col gap-2 text-sm">
      {v.flags.map((flag) =>
        // Late reads as on Today and the check-in screens.
        flag.code === "OFF_SCHEDULE" && (flag.minutes ?? 0) > 0 ? (
          <LateLine key={flag.code} text={flagLine(flag, v.scheduledStart, words)} />
        ) : (
          <span key={flag.code} className="flex items-start gap-2">
            <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
            {flagLine(flag, v.scheduledStart, words)}
          </span>
        ),
      )}
      <span className="pl-6 text-secondary">{t.visit.supervisorReviews}</span>
    </div>
  );
}

/** While the visit runs: when it started and is booked until, the checks and the units left. */
export function RunningFacts({ mine, words }: { mine: MyVisit; words: Words }) {
  const { t, f } = words;
  const v = mine.visit;
  return (
    <div className="@container">
      <div className={FACTS}>
        <Fact icon={<Clock aria-hidden />}>{t.home.checkedInAt(f.clock(v.checkIn!.time), f.clock(v.scheduledEnd.time))}</Fact>
        <Checks mine={mine} words={words} />
        <UnitsFact mine={mine} words={words} />
      </div>
    </div>
  );
}

/** The same on a phone's Details tab, where the strip above already shows the time. */
export function ThisVisitCard({ mine, words }: { mine: MyVisit; words: Words }) {
  return (
    <Card className="md:hidden">
      <CardBody className="gap-3">
        <CardHead title={words.t.visit.thisVisit} />
        <RunningFacts mine={mine} words={words} />
      </CardBody>
    </Card>
  );
}
