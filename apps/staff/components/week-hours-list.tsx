// SCHED-03, SCHED-04: a week of times to read, days in a row with the same times joined ("Mon to Fri"), on a staff
// member's and a community partner's record.
import { Card, CardBody, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { AvailabilityWindow } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import { dayRuns, weekLines } from "@tendline/ui/week-lines";
import { getWords } from "@/lib/lang";
import { Muted } from "./definitions";

export async function WeekHoursList({ windows, empty }: { windows: AvailabilityWindow[]; empty: string }) {
  const { lang, terms, f } = await getWords();
  const runs = dayRuns(weekLines(windows, (from, to) => f.clockRange(from, to)));
  return (
    <Card>
      <CardBody>
        {runs.length ? (
          <MetadataList>
            {runs.map((r) => (
              <MetadataItem key={r.first} label={r.first === r.last ? terms.weekday[r.first] : hoursWords(lang).facility.days(terms.weekday[r.first], terms.weekday[r.last])}>
                {r.times}
              </MetadataItem>
            ))}
          </MetadataList>
        ) : (
          <Muted>{empty}</Muted>
        )}
      </CardBody>
    </Card>
  );
}
