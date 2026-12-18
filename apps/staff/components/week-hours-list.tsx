// SCHED-03, SCHED-04: a week of times to read, one row a day, on a staff
// member's record and a client's Overview.
import { Card, CardBody } from "@wizeworks/silicaui-react";
import type { AvailabilityWindow } from "@tendline/contracts";
import { weekLines } from "@tendline/ui/week-lines";
import { getWords } from "@/lib/lang";
import { Definitions, Muted } from "./definitions";

export async function WeekHoursList({ windows, empty, layout }: { windows: AvailabilityWindow[]; empty: string; layout?: "auto" | "stack" }) {
  const { terms, f } = await getWords();
  const lines = weekLines(windows, (from, to) => f.clockRange(from, to));
  if (!lines.length) {
    return (
      <Card>
        <CardBody>
          <Muted>{empty}</Muted>
        </CardBody>
      </Card>
    );
  }
  return <Definitions layout={layout} rows={lines.map((l) => [terms.weekday[l.weekday], l.times])} />;
}
