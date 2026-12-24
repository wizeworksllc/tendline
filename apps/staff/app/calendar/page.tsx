import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { CompanyCalendar, CompanyEvent } from "@tendline/contracts";
import { CalendarDays, ChevronLeft, ChevronRight } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { Muted } from "@/components/definitions";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { getCalendar } from "./data";
import { RemoveEventButton } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.calendar.title };
}

/** The month before or after "YYYY-MM". */
function step(month: string, by: -1 | 1): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

type Off = CompanyCalendar["off"][number];
type Row = { kind: "holiday"; day: string; name: string } | { kind: "event"; day: string; event: CompanyEvent } | { kind: "off"; day: string; off: Off };
const ORDER: Record<Row["kind"], number> = { holiday: 0, event: 1, off: 2 };

/**
 * CONTENT-09: the company calendar, a month at a time. The agency's holidays and
 * the office's events meant for the reader. Owner and Operations add and change
 * events here. Who is off (PTO-04): approved time off, a name and its days only.
 */
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [cal, { lang, t, terms, f }] = await Promise.all([getCalendar((await searchParams).month), getWords()]);
  const w = t.calendar;
  const es = lang === "es";
  const thisMonth = cal.today.slice(0, 7);
  const href = (m: string) => (m === thisMonth ? "/calendar" : `/calendar?month=${m}`);
  // D-131: the event forms are pages; the month on screen goes along, to come back to it.
  const month = cal.month === thisMonth ? "" : `?month=${cal.month}`;

  const rows: Row[] = [
    ...cal.holidays.map((h) => ({ kind: "holiday" as const, day: h.day, name: h.name })),
    ...cal.events.map((e) => ({ kind: "event" as const, day: e.day, event: e })),
    // Time off that began last month sits on the month's first day.
    ...cal.off.map((o) => ({ kind: "off" as const, day: o.firstDay < `${cal.month}-01` ? `${cal.month}-01` : o.firstDay, off: o })),
  ].sort((a, b) => a.day.localeCompare(b.day) || ORDER[a.kind] - ORDER[b.kind]);
  const offDays = (o: Off) => (o.firstDay === o.lastDay ? f.shortDay(o.firstDay) : w.offRange(f.shortDay(o.firstDay), f.shortDay(o.lastDay)));

  const titleOf = (e: CompanyEvent) => (es && e.titleEs ? e.titleEs : e.title);
  const placeOf = (e: CompanyEvent) => (es && e.placeEs ? e.placeEs : e.place);
  const timeOf = (e: CompanyEvent) => (e.startsAt ? (e.endsAt ? f.clockRange(e.startsAt, e.endsAt) : f.clock(e.startsAt)) : w.allDay);
  const forOf = (e: CompanyEvent) => (e.forRoles.length ? e.forRoles.map((r) => terms.staffRole[r]).join(", ") : w.everyone);

  return (
    <div className="flex flex-col gap-page">
      <PageHeader title={w.title} description={w.lede} actions={
          <>
            <SetUp page="calendar" />
            {cal.canEdit && <Link href={`/calendar/new${month}`} className="btn">{w.add}</Link>}
          </>
        }
      />

      <nav aria-label={w.title} className="flex flex-wrap items-center gap-2">
        <Link href={href(step(cal.month, -1))} className="btn btn-square max-sm:size-11" aria-label={w.previous}>
          <ChevronLeft aria-hidden className="size-4" />
        </Link>
        <Heading level={2} size={5} className="min-w-40 text-center">{f.label(f.month(cal.month))}</Heading>
        <Link href={href(step(cal.month, 1))} className="btn btn-square max-sm:size-11" aria-label={w.next}>
          <ChevronRight aria-hidden className="size-4" />
        </Link>
        {cal.month !== thisMonth && (
          <Link href="/calendar" className="btn">{w.thisMonth}</Link>
        )}
      </nav>

      {rows.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState icon={<CalendarDays aria-hidden />} title={w.none} description={w.noneText} />
          </CardBody>
        </Card>
      ) : (
        <div className="@container">
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.day}</th>
                  <th scope="col">{w.what}</th>
                  <th scope="col">{w.time}</th>
                  <th scope="col">{w.place}</th>
                  <th scope="col">{w.forWhom}</th>
                  {cal.canEdit && <th scope="col" className="w-px"><span className="sr-only">{t.settings.actions}</span></th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.kind === "holiday" ? `h-${r.day}` : r.kind === "off" ? `o-${r.off.staff.id}-${r.off.firstDay}` : r.event.id} aria-current={r.day === cal.today ? "date" : undefined}>
                    <td data-label={w.day} className="whitespace-nowrap">
                      <span className={r.day === cal.today ? "font-semibold" : undefined}>{r.kind === "off" ? offDays(r.off) : f.shortDay(r.day)}</span>
                      {r.day === cal.today && <Badge variant="soft" color="primary" className="ms-2">{w.today}</Badge>}
                    </td>
                    <th scope="row" className="font-normal">
                      {r.kind === "holiday" ? (
                        <span className="inline-flex flex-wrap items-center gap-2">
                          <span>{r.name}</span>
                          <Badge variant="soft" color="warning">{w.holiday}</Badge>
                        </span>
                      ) : r.kind === "off" ? (
                        <span className="inline-flex flex-wrap items-center gap-2">
                          <span>{r.off.staff.name}</span>
                          <Badge variant="soft" color="neutral">{w.off}</Badge>
                        </span>
                      ) : (
                        titleOf(r.event)
                      )}
                    </th>
                    <td data-label={w.time} className="whitespace-nowrap">{r.kind === "event" ? timeOf(r.event) : r.kind === "off" && r.off.part ? f.clockRange(r.off.part.start, r.off.part.end) : w.allDay}</td>
                    <td data-label={w.place}>{r.kind === "event" && placeOf(r.event) ? placeOf(r.event) : <Muted>—</Muted>}</td>
                    <td data-label={w.forWhom}>{r.kind === "event" ? forOf(r.event) : r.kind === "holiday" ? w.everyone : <Muted>—</Muted>}</td>
                    {cal.canEdit && (
                      <td className="w-px whitespace-nowrap text-end">
                        {r.kind === "event" && (
                          <span className="inline-flex gap-1">
                            <Link href={`/calendar/${r.event.id}/edit${month}`} className="btn btn-sm max-sm:min-h-11" aria-label={t.common.editNamed(titleOf(r.event))}>{t.common.edit}</Link>
                            <RemoveEventButton event={r.event} title={titleOf(r.event)} />
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>
      )}
    </div>
  );
}
