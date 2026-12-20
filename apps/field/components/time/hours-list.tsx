import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { MyWeek, TimeEntry, TimeEntryStatus } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { ChevronRight, ClipboardList, Clock, MapPin } from "@tendline/ui/icons";
import { StateLabel, type Tone } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";
import { shortName } from "@/lib/format";
import { groupHours, type HourRow } from "@/lib/time";

// Waiting is quiet: nothing for the person to do yet.
const TONE: Record<TimeEntryStatus, Tone> = { submitted: "muted", approved: "ok", sent_back: "warning" };

/** An entry's state: paid once a pay period took it, else its status. */
export function entryState(e: Pick<TimeEntry, "status" | "paid">, words: Words): { text: string; tone: Tone } {
  return e.paid ? { text: hoursWords(words.lang).time.paid, tone: "muted" } : { text: words.terms.timeEntryStatus[e.status], tone: TONE[e.status] };
}

/** One visit or entry: the whole row opens it (D-64). A visit opens its own page; other work opens beside the list, or the form when it was sent back. */
function Row({ r, shown, href, words }: { r: HourRow; shown: boolean; href: (o: { open?: string; log?: string }) => string; words: Words }) {
  const { lang, t, terms, f } = words;
  const w = t.travel;
  const visit = r.kind === "visit";
  const target = r.kind === "visit" ? (r.x.kind === "visit" ? `/visits/${r.x.id}` : `/sessions/${r.x.id}`) : r.x.status === "sent_back" ? href({ log: r.x.id }) : href({ open: r.x.id });
  const range = r.kind === "visit" ? (!r.x.end ? `${f.clock(r.x.start)} · ${w.underWay}` : r.x.endDay ? w.range(f.clock(r.x.start), `${f.label(f.weekday(r.x.endDay))} ${f.clock(r.x.end)}`) : f.clockRange(r.x.start, r.x.end)) : f.clockRange(r.x.start, r.x.end);
  const state = r.kind === "entry" ? entryState(r.x, words) : null;
  return (
    <ListRow className={`row-link-host min-h-16 items-center gap-3 border-t border-base-300 px-4 py-2.5 md:px-5 ${shown ? "xl:bg-primary/10" : ""}`}>
      <span aria-hidden className={`flex size-8 shrink-0 items-center justify-center rounded-field ${visit ? "bg-base-200 text-secondary" : "bg-primary/10 text-primary"}`}>
        {visit ? <MapPin className="size-4" /> : <ClipboardList className="size-4" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <Link href={target} className="row-link font-semibold text-base-content no-underline">
            {r.kind === "visit" ? (r.x.kind === "visit" ? shortName(r.x.name) : r.x.name) : timeKindName(r.x.kind, lang)}
          </Link>
          {state && <StateLabel text={state.text} tone={state.tone} size="sm" />}
        </span>
        <span className="text-sm text-secondary">
          {r.kind === "visit"
            ? w.visitRow(range, r.x.serviceName ?? (r.x.sessionService ? terms.service[r.x.sessionService] : null))
            : `${range} · ${r.x.client ? shortName(r.x.client.name) : w.noIndividual}`}
        </span>
        {r.kind === "entry" && r.x.status === "sent_back" && r.x.decided?.note && <span className="text-sm text-error">{r.x.decided.note}</span>}
      </span>
      <span className="shrink-0 font-semibold tabular-nums">{f.duration(r.x.minutes)}</span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
    </ListRow>
  );
}

/** TIME-01 (D-101): the week's visits and other work by day, each day with its hours. `shown`: the entry beside the list from 1280 px. */
export function HoursList({ week, today, shown, href, words }: { week: MyWeek; today: string; shown: string | null; href: (o: { open?: string; log?: string }) => string; words: Words }) {
  const { t, f } = words;
  const w = t.travel;
  const days = groupHours(week.visits, week.entries);
  if (!days.length) {
    return (
      <Card>
        <CardBody>
          <EmptyState icon={<Clock aria-hidden />} title={w.noHours} description={w.noHoursText} />
        </CardBody>
      </Card>
    );
  }
  return (
    <Card className="overflow-hidden">
      {days.map(({ day, minutes, rows }) => {
        const name = `${f.label(f.weekday(day))}, ${f.monthDay(day)}`;
        return (
          <section key={day} aria-labelledby={`hours-${day}`}>
            <Heading id={`hours-${day}`} level={3} size={6} className="flex justify-between gap-3 px-4 pt-4 pb-2 text-sm text-secondary md:px-5">
              <span>{day === today ? w.today(name) : name}</span>
              <span className="tabular-nums">{f.duration(minutes)}</span>
            </Heading>
            <List>
              {rows.map((r) => <Row key={r.x.id} r={r} shown={r.kind === "entry" && r.x.id === shown} href={href} words={words} />)}
            </List>
          </section>
        );
      })}
    </Card>
  );
}
