import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { MyPartner } from "@tendline/contracts";
import type { Booked } from "@/components/visits/calendar-data";
import { entryOf } from "@/components/visits/entry";
import { RecordSection } from "@/components/record-parts";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/next-card";

const whenOf = (b: Booked) => (b.kind === "visit" ? b.visit.scheduledStart : b.session.scheduledStart);
const order = (b: Booked) => `${whenOf(b).day}T${whenOf(b).time}`;

/** VISIT-18: the reader's own next visits and sessions at a partner, soonest first. Nothing when none is booked. */
export function PlaceBooked({ place, words }: { place: Pick<MyPartner, "visits" | "sessions">; words: Words }) {
  const { t, f } = words;
  const booked = [...place.visits.map((visit): Booked => ({ kind: "visit", visit })), ...place.sessions.map((session): Booked => ({ kind: "session", session }))].sort((a, b) => order(a).localeCompare(order(b)));
  if (!booked.length) return null;
  return (
    <RecordSection id="booked" title={t.places.comingUp} card={false}>
      <Card className="@container">
        <Table size="sm" stack="lg">
          <caption className="sr-only">{t.places.comingUp}</caption>
          <thead>
            <tr>
              <th scope="col">{t.clients.visits.visit}</th>
              <th scope="col">{t.clients.visits.service}</th>
              <RowOpenHead label={t.index.open} />
            </tr>
          </thead>
          <tbody>
            {booked.map((b) => {
              const e = entryOf(b, words);
              return (
                <tr key={e.id} className={`row-link-host ${ROW_ROOM}`}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col whitespace-nowrap tabular-nums">
                      <Link href={e.href} scroll={false} className="row-link font-semibold">{f.label(f.shortDay(whenOf(b).day))}</Link>
                      <span className="text-sm text-secondary">{e.range}</span>
                    </span>
                  </th>
                  <td className="w-full">
                    <span className="flex flex-col items-start gap-0.5">
                      {b.kind === "visit" && <span className="font-semibold">{e.who}</span>}
                      <span className={b.kind === "visit" ? "text-sm text-secondary" : "font-semibold"}>{b.kind === "visit" ? b.visit.service.name : e.what}</span>
                      {e.state && <StateLabel {...e.state} size="sm" />}
                    </span>
                  </td>
                  <RowOpen />
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </RecordSection>
  );
}
