import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { MyWeek, TimeEntry, TimeEntryStatus, WeekVisit } from "@tendline/contracts";
import { hoursWords, LOCALES, timeKindName, type Lang } from "@tendline/i18n";
import { ChevronLeft, ChevronRight, CircleCheck, ClipboardList, Clock, MapPin } from "@tendline/ui/icons";
import { SidePanelHeader } from "@/components/list-and-panel";
import { StateLabel, type Tone } from "@/components/state-label";
import type { getWords } from "@/lib/lang";

export type Words = Awaited<ReturnType<typeof getWords>>;

/** The day `n` days from an ISO day. */
export function plusDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The month after or before "2026-12". */
export function plusMonths(month: string, n: number): string {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}

/** Hours as the office reads them in a table: "4.75", "6.0" (D-103). */
export function hourNumber(minutes: number, lang: Lang): string {
  return new Intl.NumberFormat(LOCALES[lang], { minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(Math.round((minutes / 60) * 100) / 100);
}

export const firstName = (name: string) => name.split(" ")[0] ?? name;

// Waiting is quiet in a list (nothing to do yet for the person); in the office it is the work.
const TONE: Record<TimeEntryStatus, Tone> = { submitted: "waiting", approved: "ok", sent_back: "warning" };

/** An entry's state: paid once a pay period took it, else its status. */
export function entryState(e: Pick<TimeEntry, "status" | "paid">, words: Words): { text: string; tone: Tone } {
  return e.paid ? { text: hoursWords(words.lang).time.paid, tone: "muted" } : { text: words.terms.timeEntryStatus[e.status], tone: TONE[e.status] };
}

/** A week or month stepper: before, the range, after. A side that can't move keeps its room. */
export function Stepper({ label, title, before, after, beforeLabel, afterLabel }: { label: string; title: string; before: string | null; after: string | null; beforeLabel: string; afterLabel: string }) {
  const step = (href: string | null, name: string, icon: React.ReactNode) =>
    href ? (
      <Link href={href} scroll={false} className="btn btn-square max-sm:size-11" aria-label={name}>
        {icon}
      </Link>
    ) : (
      <span aria-hidden className="size-10 max-sm:size-11" />
    );
  return (
    <nav aria-label={label} className="flex items-center gap-2">
      {step(before, beforeLabel, <ChevronLeft aria-hidden className="size-4" />)}
      <Heading level={2} size={5} className="min-w-44 text-center whitespace-nowrap max-sm:flex-1">{title}</Heading>
      {step(after, afterLabel, <ChevronRight aria-hidden className="size-4" />)}
    </nav>
  );
}

type Row = { kind: "visit"; x: WeekVisit } | { kind: "entry"; x: TimeEntry };

/** A day's visits and entries, earliest first. */
function byStart(visits: WeekVisit[], entries: TimeEntry[]): Row[] {
  return [...visits.map((x): Row => ({ kind: "visit", x })), ...entries.map((x): Row => ({ kind: "entry", x }))].sort((a, b) => a.x.start.localeCompare(b.x.start));
}

/**
 * TIME-01 (D-101, D-103): a week of visits and other work by day, newest day
 * first, each with its hours. As the consultant app shows a person their own.
 * A visit opens its record; an entry opens beside the list (`open`).
 */
export function WeekDays({ week, today, shown, open, words }: { week: MyWeek; today: string; shown: string | null; open: (id: string) => string; words: Words }) {
  const { lang, f, terms } = words;
  const w = hoursWords(lang).office;
  const days = [...new Set([...week.visits.map((v) => v.day), ...week.entries.map((e) => e.day)])].sort().reverse();
  if (!days.length) {
    return (
      <Card>
        <CardBody>
          <EmptyState icon={<Clock aria-hidden />} title={w.weekEmpty} description={w.weekEmptyText} />
        </CardBody>
      </Card>
    );
  }
  return (
    <Card className="overflow-hidden">
      {days.map((day) => {
        const rows = byStart(week.visits.filter((v) => v.day === day), week.entries.filter((e) => e.day === day));
        const minutes = rows.reduce((n, r) => n + (r.kind === "entry" && r.x.status === "sent_back" ? 0 : r.x.minutes), 0);
        const name = `${f.label(f.weekday(day))}, ${f.monthDay(day)}`;
        return (
          <section key={day} aria-labelledby={`day-${day}`}>
            <Heading id={`day-${day}`} level={3} size={6} className="flex justify-between gap-3 px-4 pt-4 pb-2 text-sm text-secondary md:px-5">
              <span>{day === today ? w.today(name) : name}</span>
              <span className="tabular-nums">{f.duration(minutes)}</span>
            </Heading>
            <List>
              {rows.map((r) => {
                const visit = r.kind === "visit";
                const back = r.kind === "entry" && r.x.status === "sent_back";
                const range = r.kind === "visit" ? (r.x.end ? f.clockRange(r.x.start, r.x.end) : `${f.clock(r.x.start)} · ${w.underWay}`) : f.clockRange(r.x.start, r.x.end);
                const what = r.kind === "visit" ? (r.x.serviceName ?? (r.x.sessionService ? terms.service[r.x.sessionService] : null)) : r.x.client ? r.x.client.name : w.noIndividual;
                const title = r.kind === "visit" ? r.x.name : timeKindName(r.x.kind, lang);
                const href = r.kind === "visit" ? (r.x.kind === "visit" ? `/visits/${r.x.id}` : null) : open(r.x.id);
                const state = r.kind === "entry" ? entryState(r.x, words) : null;
                return (
                  <ListRow
                    key={r.x.id}
                    className={`${href ? "row-link-host" : ""} min-h-16 items-center gap-3 border-t border-base-300 px-4 py-2.5 md:px-5 ${r.kind === "entry" && r.x.id === shown ? "bg-primary/10" : ""}`}
                  >
                    <span aria-hidden className={`flex size-8 shrink-0 items-center justify-center rounded-field ${visit ? "bg-base-200 text-secondary" : "bg-primary/10 text-primary"}`}>
                      {visit ? <MapPin className="size-4" /> : <ClipboardList className="size-4" />}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        {href ? (
                          <Link href={href} scroll={false} className="row-link font-semibold text-base-content no-underline">{title}</Link>
                        ) : (
                          <span className="font-semibold">{title}</span>
                        )}
                        {state && <StateLabel text={state.text} tone={state.tone} size="sm" />}
                      </span>
                      <span className="text-sm text-secondary">{what ? `${range} · ${what}` : range}</span>
                      {back && r.x.decided?.note && <span className="text-sm">{r.x.decided.note}</span>}
                    </span>
                    <span className={`shrink-0 font-semibold tabular-nums ${back ? "text-secondary line-through" : ""}`}>{f.duration(r.x.minutes)}</span>
                  </ListRow>
                );
              })}
            </List>
          </section>
        );
      })}
    </Card>
  );
}

/**
 * TIME-03 (D-103): one entry of other work: what it was, then the rest of that
 * person's day, so the reader sees it fits. `day` is left out for the reader's own.
 */
export function EntryDetails({
  entry: e,
  supervisor,
  day,
  weekHref,
  words,
}: {
  entry: TimeEntry;
  supervisor: string | null;
  day: { visits: WeekVisit[]; entries: TimeEntry[] } | null;
  weekHref: string | null;
  words: Words;
}) {
  const { lang, f, terms } = words;
  const h = hoursWords(lang);
  const w = h.office;
  const state = entryState(e, words);
  const line = e.paid
    ? h.time.paid
    : e.decided && e.status === "approved"
      ? h.time.approvedBy(e.decided.by?.name ?? null, f.shortDay(e.decided.on))
      : e.decided && e.status === "sent_back"
        ? h.time.sentBackBy(e.decided.by?.name ?? null, f.shortDay(e.decided.on))
        : w.approvesIt(supervisor);
  const rows = day ? byStart(day.visits, day.entries) : [];
  return (
    <>
      <SidePanelHeader id="entry-title" title={timeKindName(e.kind, lang)} aside={<StateLabel text={state.text} tone={state.tone} />}>
        <span>{`${e.staff.name} · ${f.label(f.longDay(e.day))}, ${f.clockRange(e.start, e.end)}`}</span>
        <span className="text-sm text-secondary">{line}</span>
      </SidePanelHeader>
      <MetadataList className="grid-cols-1 gap-x-6 sm:grid-cols-[max-content_1fr] [&_.metadata-list-value]:text-start">
        <MetadataItem label={w.length}>{f.duration(e.minutes)}</MetadataItem>
        <MetadataItem label={h.time.client}>{e.client ? e.client.name : <span className="text-secondary">{w.noIndividual}</span>}</MetadataItem>
        <MetadataItem label={h.time.note}>{e.note ? <span className="whitespace-pre-line">{e.note}</span> : <span className="text-secondary">—</span>}</MetadataItem>
        {e.status === "sent_back" && e.decided?.note && <MetadataItem label={w.whySentBack}>{e.decided.note}</MetadataItem>}
      </MetadataList>
      {day && (
        <section aria-labelledby="entry-day" className="flex flex-col">
          <div className="flex items-baseline justify-between gap-3 border-b border-base-300 pb-2">
            <Heading id="entry-day" level={3} size={6}>{w.dayOf(firstName(e.staff.name), f.label(f.weekday(e.day)))}</Heading>
            {weekHref && <Link href={weekHref} className="link link-primary text-sm font-semibold">{w.seeWeek}</Link>}
          </div>
          <ul className="flex flex-col">
            {rows.map((r) => {
              const self = r.kind === "entry" && r.x.id === e.id;
              const range = r.kind === "visit" ? (r.x.end ? f.clockRange(r.x.start, r.x.end) : f.clock(r.x.start)) : f.clockRange(r.x.start, r.x.end);
              const title = self ? w.thisEntry : r.kind === "visit" ? w.visit(r.x.name) : timeKindName(r.x.kind, lang);
              const sub = r.kind === "visit" ? (r.x.serviceName ?? (r.x.sessionService ? terms.service[r.x.sessionService] : null)) : self ? timeKindName(r.x.kind, lang) : terms.timeEntryStatus[r.x.status];
              return (
                <li key={r.x.id} className={`grid grid-cols-[8.5rem_1fr] gap-3 border-b border-base-300 px-2 py-2.5 ${self ? "bg-primary/10" : ""}`}>
                  <span className="tabular-nums">{range}</span>
                  <span className="flex min-w-0 flex-col">
                    <span className="font-semibold">{title}</span>
                    {sub && <span className="text-sm text-secondary">{sub}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
          {/* TIME-02: logging refuses an overlap, so an entry here never has one. */}
          <p className="mt-2.5 flex items-center gap-1.5 text-sm text-secondary">
            <CircleCheck aria-hidden className="size-4 text-success" />
            {w.noOverlap}
          </p>
        </section>
      )}
    </>
  );
}
