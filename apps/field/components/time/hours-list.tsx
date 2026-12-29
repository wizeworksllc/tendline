import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { TimeEntry, TimeEntryStatus } from "@tendline/contracts";
import { hoursWords, timeKindName, type FieldWords, type Lang } from "@tendline/i18n";
import { ClipboardList, Clock, MapPin } from "@tendline/ui/icons";
import { RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { ListRows, SortHead } from "@/components/list-parts";
import { NoneFound } from "@/components/none-found";
import { PersonAvatar } from "@/components/person-avatar";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { StateLabel, type Tone } from "@/components/state-label";
import type { Words } from "@/components/today/next-card";
import { shortName } from "@/lib/format";
import { entryFormHref, entryHref, HOUR_START, type HourRow, type HourSort } from "@/lib/time";

// Waiting is quiet: nothing for the person to do yet.
const TONE: Record<TimeEntryStatus, Tone> = { submitted: "muted", approved: "ok", sent_back: "warning" };

/** An entry's state: paid once a pay period took it, else its status. */
export function entryState(e: Pick<TimeEntry, "status" | "paid">, words: Words): { text: string; tone: Tone } {
  return e.paid ? { text: hoursWords(words.lang).time.paid, tone: "muted" } : { text: words.terms.timeEntryStatus[e.status], tone: TONE[e.status] };
}

/** D-159: what the hours can be sorted by, for the table's column names and a phone's Sort. */
export const hourColumns = ({ travel: w }: Pick<FieldWords, "travel">): Record<HourSort, SortColumn<HourSort>> => ({
  work: { key: "work", label: w.work, holds: "text" },
  day: { key: "day", label: w.day, holds: "date" },
  status: { key: "status", label: w.status, holds: "status" },
  hours: { key: "hours", label: w.week, holds: "number" },
});

/** The individual ("Darnell V."), the facility, or the kind of other work. */
export const workName = (r: HourRow, lang: Lang) => (r.kind === "entry" ? timeKindName(r.x.kind, lang) : r.x.kind === "visit" ? shortName(r.x.name) : r.x.name);

/** One visit or entry: the whole row opens it (D-64). A visit and other work open in the side panel; other work that was sent back opens its form. */
function Row({ r, week, words }: { r: HourRow; week: string | null; words: Words }) {
  const { lang, t, terms, f } = words;
  const w = t.travel;
  const target = r.kind === "visit" ? (r.x.kind === "visit" ? `/visits/${r.x.id}` : `/sessions/${r.x.id}`) : r.x.status === "sent_back" ? entryFormHref(r.x.id, week) : entryHref(r.x.id, week);
  const range = r.kind === "visit" ? (!r.x.end ? `${f.clock(r.x.start)} · ${w.underWay}` : r.x.endDay ? w.range(f.clock(r.x.start), `${f.label(f.weekday(r.x.endDay))} ${f.clock(r.x.end)}`) : f.clockRange(r.x.start, r.x.end)) : f.clockRange(r.x.start, r.x.end);
  const state = r.kind === "entry" ? entryState(r.x, words) : null;
  const name = workName(r, lang);
  const under = r.kind === "visit" ? (r.x.serviceName ?? (r.x.sessionService ? terms.service[r.x.sessionService] : null)) : r.x.client ? shortName(r.x.client.name) : w.noIndividual;
  return (
    <tr className={`row-link-host ${ROW_ROOM}`}>
      <th scope="row" className="font-normal @max-xl:grow @max-xl:basis-[calc(100%-7rem)]">
        <span className="flex min-w-0 items-center gap-3">
          {r.kind === "visit" && r.x.kind === "visit" ? (
            <PersonAvatar name={name} size="sm" label={false} className="flex-none" />
          ) : (
            <span aria-hidden className={`flex size-8 flex-none items-center justify-center rounded-field ${r.kind === "visit" ? "bg-base-200 text-secondary" : "bg-primary/10 text-primary"}`}>
              {r.kind === "visit" ? <MapPin className="size-4" /> : <ClipboardList className="size-4" />}
            </span>
          )}
          <span className="flex min-w-0 flex-col">
            <Link href={target} scroll={false} className="row-link font-semibold">{name}</Link>
            {under && <span className="text-sm text-secondary">{under}</span>}
          </span>
        </span>
      </th>
      <td className="whitespace-nowrap @max-xl:order-2 @max-xl:basis-full">
        <span className="flex flex-col @max-xl:flex-row @max-xl:gap-2">
          <span>{f.label(f.shortDay(r.x.day))}</span>
          <span className="text-sm text-secondary">{range}</span>
        </span>
      </td>
      <td className="@max-xl:order-3 @max-xl:basis-full">
        {state ? (
          <span className="flex flex-col items-start gap-0.5">
            <StateLabel text={state.text} tone={state.tone} />
            {r.kind === "entry" && r.x.status === "sent_back" && r.x.decided?.note && <span className="text-sm text-error">{r.x.decided.note}</span>}
          </span>
        ) : (
          <span className="text-sm text-secondary">{w.fromLog}</span>
        )}
      </td>
      <td className="font-semibold whitespace-nowrap tabular-nums @max-xl:order-1">{f.duration(r.x.minutes)}</td>
      <RowOpen />
    </tr>
  );
}

/** TIME-01 (D-101, D-159): the week's visits and other work in one table. In a narrow space each row is a card. any: the week has hours, whatever the filter leaves. `weekParam`: the week as the address says it, null for this week. */
export function HoursList({ rows, any, weekParam, words }: { rows: HourRow[]; any: boolean; weekParam: string | null; words: Words }) {
  const { lang, t, f } = words;
  const w = t.travel;
  const c = hourColumns(t);
  const text = (r: HourRow) => [workName(r, lang), r.kind === "visit" ? r.x.serviceName : r.x.client && shortName(r.x.client.name), f.shortDay(r.x.day)].filter(Boolean).join(" ");
  return (
    <ListRows rows={rows.map((r) => ({ id: r.x.id, text: text(r) }))} empty={any ? <NoneFound title={t.index.noMatch} text={t.index.noMatchText} /> : <NoneFound icon={<Clock aria-hidden />} title={w.noHours} text={w.noHoursText} />}>
      <Card>
        <Table size="sm" stack="xl">
          <thead>
            <tr>
              <SortHead column={c.work} start={HOUR_START} />
              <SortHead column={c.day} start={HOUR_START} />
              <SortHead column={c.status} start={HOUR_START} />
              <SortHead column={c.hours} start={HOUR_START} />
              <RowOpenHead label={t.index.open} />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <RowShown key={r.x.id} id={r.x.id}>
                <Row r={r} week={weekParam} words={words} />
              </RowShown>
            ))}
          </tbody>
        </Table>
      </Card>
    </ListRows>
  );
}
