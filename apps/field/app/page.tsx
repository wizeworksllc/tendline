import Link from "next/link";
import { Badge, Button, Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { ContentToday, FacilitySession, MyDay, MyDrive, MyUnitsLeft, VisitSummary } from "@tendline/contracts";
import { Bell, Car, ChevronRight, CircleCheck, Clock, FileText, GraduationCap, Hourglass, MapPin, QrCode } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { OutboxNotice } from "@/components/outbox-sync";
import { LateLine, StateLabel, visitState } from "@/components/state-label";
import { TenantTile } from "@/components/tenant-tile";
import { api, getBranding } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { visitPath } from "@/lib/visit";
import { localize } from "@tendline/i18n";
import { getMyContent } from "./library/data";
import { cardMark, KindIcon, MarkBadge } from "./library/marks";
import { getNotifications } from "./notifications/data";
import { getMyTraining } from "./training/data";

type Words = Awaited<ReturnType<typeof getWords>>;

export async function generateMetadata() {
  const [w, branding] = await Promise.all([getWords(), getBranding()]);
  const title = w.t.home.title;
  // The layout's "%s | Agency" template skips a page in its own segment, so Today writes the whole title.
  return { title: { absolute: branding ? `${title} | ${branding.displayName}` : title } };
}

/** "Crisis visit · Home · 2.4 mi": the miles when the drive is known. */
const what = (v: VisitSummary, w: Words, drive?: MyDrive) =>
  [v.service.name, w.terms.visitLocation[v.location], drive && w.f.miles(drive.miles)].filter(Boolean).join(" · ");

/** What a row needs beyond the visit: its drive, the units left on its authorization (VISIT-01), and whether the client moved since the last visit. */
type Extra = { drive?: MyDrive | undefined; units?: MyUnitsLeft | undefined; moved: boolean };

export default async function TodayPage() {
  const res = await api("/me/day");
  if (!res.ok) throw new Error(`GET /me/day failed with ${res.status}`);
  const day = (await res.json()) as MyDay;
  const [branding, training, notices, news, w] = await Promise.all([getBranding(), getMyTraining(), getNotifications(), getMyContent(), getWords()]);
  const { t, f } = w;
  // LMS-02: a course the office gave this person, still to finish.
  const course = training.items.find((c) => !c.completedOn);

  // The visit to look at now: the one under way, else the next one not started.
  const next =
    day.visits.find((v) => v.status === "in_progress" && !v.checkOut) ?? day.visits.find((v) => v.status === "scheduled");
  const rest = day.visits.filter((v) => v !== next);
  // Visits booked before the one to look at now are earlier today, not later: a finished or sent-back visit from this morning is not still to come.
  const at = (v: VisitSummary) => `${v.scheduledStart.day}T${v.scheduledStart.time}`;
  const earlier = next ? rest.filter((v) => at(v) < at(next)) : [];
  const later = next ? rest.filter((v) => at(v) >= at(next)) : rest;
  const extra = (v: VisitSummary): Extra => ({
    drive: day.drives.find((d) => d.visitId === v.id),
    units: day.unitsLeft.find((u) => u.visitId === v.id),
    moved: day.newAddress.includes(v.id),
  });
  // F05: a note the office sent back is a fix request: it goes first.
  const owed = [...day.notesToFinish, ...day.visits.filter((v) => v.status === "sent_back" || (v.status === "in_progress" && v.checkOut))].sort(
    (a, b) => Number(b.status === "sent_back") - Number(a.status === "sent_back"),
  );

  return (
    <>
      <AppBar mark={<TenantTile branding={branding!} />} title={
          // A phone shows the short day, so a long Spanish date and the sync state both fit at 360 px.
          <>
            <span className="sm:hidden">{f.label(f.shortDay(day.today))}</span>
            <span className="hidden sm:inline">{f.label(f.longDay(day.today))}</span>
          </>
        } />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 lg:pb-12 md:gap-5`}>
        {day.visits.length > 0 && <p className="-mt-2 hidden text-secondary lg:block">{t.home.summary(day.visits.length)}</p>}
        <OutboxNotice />
        {/* PLAT-04: new notices, one tap from the day. */}
        {notices.unread > 0 && (
          <Card>
            <CardBody className="p-0">
              <Link href="/notifications" className="flex min-h-12 items-center gap-3 rounded-box px-4 py-3 font-semibold text-base-content no-underline hover:bg-base-200">
                <Bell aria-hidden className="size-5 shrink-0 text-primary" />
                <span className="flex-1">{t.notices.homeNew(notices.unread)}</span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
              </Link>
            </CardBody>
          </Card>
        )}
        {/* A phone reads one column, in this order: next visit, later today, notes to finish, this week, news, training.
            From 768 px the day is on the left; notes, this week, news and training on the right, in the same order. */}
        <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:items-start md:gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="contents md:flex md:flex-col md:gap-5">
        {next && <div className="order-1"><NextVisit v={next} w={w} {...extra(next)} /></div>}
        {day.visits.length === 0 && day.sessions.length === 0 ? (
          <Card className="order-2">
            <CardBody>
              <EmptyState size="sm" title={t.home.noVisits} description={t.home.noVisitsText} />
            </CardBody>
          </Card>
        ) : (
          ([[later, next ? t.home.laterToday : t.home.title], [earlier, t.home.earlierToday]] as const).map(
            ([list, title]) =>
              list.length > 0 && (
                <Card key={title} className="order-2 @container">
                  <CardBody className="gap-1 pb-2">
                    <Heading level={2} size={6}>{title}</Heading>
                    <List className="-mx-1">
                      {list.map((v) => (
                        <ListRow key={v.id} className="p-0">
                          <VisitRow v={v} w={w} {...extra(v)} />
                        </ListRow>
                      ))}
                    </List>
                  </CardBody>
                </Card>
              ),
          )
        )}
        {day.sessions.length > 0 && (
          <Card className="order-2 @container">
            <CardBody className="gap-1 pb-2">
              <Heading level={2} size={6}>{t.home.atFacility}</Heading>
              <List className="-mx-1">
                {day.sessions.map((x) => (
                  <ListRow key={x.id} className="p-0">
                    <SessionRow s={x} w={w} />
                  </ListRow>
                ))}
              </List>
            </CardBody>
          </Card>
        )}
        </div>

        <div className="contents md:flex md:flex-col md:gap-5">
        {owed.length > 0 && (
          <Card className="order-3">
            <CardBody className="gap-1 pb-2">
              <div className="flex items-center gap-2">
                <Heading level={2} size={6}>{t.home.notesToFinish}</Heading>
                <Badge color="warning" variant="soft">{owed.length}</Badge>
              </div>
              <p className="text-sm text-secondary">{t.home.notesToFinishText}</p>
              <List className="-mx-1 mt-1">
                {owed.map((v) => (
                  <ListRow key={v.id} className="p-0">
                    <Link href={`/visits/${v.id}/note`} className="flex min-h-14 w-full items-center gap-3 rounded-field px-1 py-2 hover:bg-base-200">
                      <FileText aria-hidden className="size-5 shrink-0 text-secondary" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-semibold">{clientName(v.client)}</span>
                          {v.status === "sent_back" && <StateLabel text={t.home.sentBack} tone="error" />}
                        </span>
                        <span className="text-sm text-secondary">
                          {f.label([v.scheduledStart.day === day.today ? t.home.title : f.shortDay(v.scheduledStart.day), v.service.name].join(" · "))}
                        </span>
                      </span>
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                    </Link>
                  </ListRow>
                ))}
              </List>
            </CardBody>
          </Card>
        )}
        {owed.length === 0 && day.visits.length > 0 && (
          <Card className="order-3 hidden md:flex">
            <CardBody className="flex-row items-center gap-3">
              <CircleCheck aria-hidden className="size-5 shrink-0 text-success" />
              <span className="flex flex-col">
                <span className="font-semibold">{t.home.noNotes}</span>
                <span className="text-sm text-secondary">{t.home.noNotesText}</span>
              </span>
            </CardBody>
          </Card>
        )}
        {/* What this week's work adds up to, from check-in to check-out. */}
        <Card className="order-4">
          <CardBody className="gap-1">
            <div className="flex items-baseline justify-between gap-3">
              <Heading level={2} size={6}>{t.home.thisWeek}</Heading>
              <span className="font-semibold tabular-nums">{t.home.hours(f.number(day.week.minutes / 60, 1))}</span>
            </div>
            <p className="text-sm text-secondary">{t.home.hoursText}</p>
          </CardBody>
        </Card>
        {/* CONTENT-03: what the office sent that is new, changed or waits for a confirmation. After the work on a phone. */}
        {news && news.cards.length > 0 && <div className="order-5"><NewsCards news={news} agency={branding!.displayName} w={w} /></div>}
        {course && (
          <Card className="order-6">
            <CardBody className="p-0">
              <Link href={`/training/${course.enrollmentId}`} className="flex min-h-16 items-center gap-3 rounded-box px-5 py-4 text-base-content no-underline hover:bg-base-200">
                <GraduationCap aria-hidden className="size-5 shrink-0 text-primary" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-semibold">{localize(course.title, w.lang)}</span>
                  <span className="text-sm text-secondary">
                    {t.home.training(course.done, course.lessons.length)}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
              </Link>
            </CardBody>
          </Card>
        )}
        </div>
        </div>
      </main>
    </>
  );
}

function NewsCards({ news, agency, w }: { news: ContentToday; agency: string; w: Words }) {
  const { t } = w;
  return (
    <Card>
      <CardBody className="gap-1 pb-2">
        <Heading level={2} size={6}>{t.library.fromAgency(agency)}</Heading>
        <List className="-mx-1">
          {news.cards.map((c) => (
            <ListRow key={c.id} className="p-0">
              <Link href={`/library/${c.id}`} className="flex min-h-14 w-full items-start gap-3 rounded-field px-1 py-2.5 text-base-content no-underline hover:bg-base-200">
                <KindIcon kind={c.kind} />
                <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                  <span className="font-semibold">{c.title}</span>
                  {c.summary && <span className="line-clamp-2 text-sm text-secondary">{c.summary}</span>}
                  <MarkBadge mark={cardMark(c, t.library)} />
                </span>
                <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0 text-secondary" />
              </Link>
            </ListRow>
          ))}
        </List>
        {news.more > 0 && (
          <Link href="/library" className="link link-hover inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold text-primary">
            {t.library.more(news.more)}
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        )}
      </CardBody>
    </Card>
  );
}

function NextVisit({ v, w, drive, units, moved }: { v: VisitSummary; w: Words } & Extra) {
  const { t, f } = w;
  const now = v.status === "in_progress";
  return (
    // The card reacts to its own width: on a wide screen the action sits at the right of the details.
    <Card className="@container border-primary">
      <CardBody className="gap-3 @2xl:flex-row @2xl:items-end @2xl:justify-between @2xl:gap-8">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            {v.late && !now ? (
              <LateLine text={t.home.late(f.clock(v.scheduledStart.time))} />
            ) : (
              <span className="text-sm font-semibold text-primary">
                {now ? t.home.nowSince(f.clock(v.checkIn!.time)) : t.home.next(f.clock(v.scheduledStart.time))}
              </span>
            )}
            <span className="truncate text-xl font-semibold">{clientName(v.client)}</span>
            <span className="text-sm text-secondary">{what(v, w, drive)}</span>
          </div>
          <Shown v={v} w={w} moved={moved} />
        </div>
        <div className="flex flex-col gap-1 text-sm text-secondary">
          <p className="flex items-center gap-2">
            <Clock aria-hidden className="size-4 shrink-0" />
            {t.home.booked(f.clockRange(v.scheduledStart.time, v.scheduledEnd.time))}
          </p>
          {drive && !now && !v.late && (
            <p className="flex items-center gap-2">
              <Car aria-hidden className="size-4 shrink-0" />
              {t.home.leaveBy(f.clock(drive.leaveBy))}
            </p>
          )}
          {units && units.left > 0 && (
            <p className="flex items-center gap-2">
              <Hourglass aria-hidden className="size-4 shrink-0" />
              {t.home.unitsLeft(f.units(units.left, units.unit))}
            </p>
          )}
          {units && units.left <= 0 && <NoUnits w={w} />}
        </div>
        </div>
        {now ? (
          <Button render={<Link href={`/visits/${v.id}`} />} color="primary" size="lg" className="w-full @sm:w-auto @sm:self-start @sm:px-8 @2xl:self-end">
            {t.home.openVisit}
          </Button>
        ) : (
          <Button render={<Link href={`/visits/${v.id}/check-in`} />} color="primary" size="lg" className="w-full @sm:w-auto @sm:self-start @sm:px-8 @2xl:self-end">
            {v.location === "facility" ? <MapPin aria-hidden /> : <QrCode aria-hidden />}
            {t.home.checkIn}
          </Button>
        )}
      </CardBody>
    </Card>
  );
}

function VisitRow({ v, w, drive, units, moved }: { v: VisitSummary; w: Words } & Extra) {
  const { t, f } = w;
  const inner = (
    <>
      <span className={TIME}>{f.clock(v.scheduledStart.time)}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-semibold">{clientName(v.client)}</span>
        <span className="text-sm text-secondary">{what(v, w, drive)}</span>
        {units && units.left > 0 && <span className="text-sm text-secondary">{t.home.left(f.units(units.left, units.unit))}</span>}
        {units && units.left <= 0 && <span className="mt-1"><NoUnits w={w} /></span>}
        <span className="mt-1 empty:hidden @sm:hidden"><Shown v={v} w={w} moved={moved} /></span>
      </span>
      <span className="hidden @sm:contents"><Shown v={v} w={w} moved={moved} /></span>
      <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0 text-secondary" />
    </>
  );
  return (
    <Link
      href={visitPath(v)}
      className="flex min-h-14 w-full items-start gap-3 rounded-field px-1 py-2.5 hover:bg-base-200"
    >
      {inner}
    </Link>
  );
}

/** D-65: a row's time in the body font with even-width digits, as the staff app shows times. */
const TIME = "w-20 shrink-0 whitespace-nowrap pt-0.5 text-sm font-semibold tabular-nums";

/** F05: the authorization has no units left, so the visit cannot be billed. A short badge (D-62) and what to do. */
function NoUnits({ w }: { w: Words }) {
  return (
    <span className="flex flex-col items-start gap-1">
      <StateLabel text={w.t.home.noUnits} tone="error" />
      <span className="text-sm text-secondary">{w.t.home.noUnitsText}</span>
    </span>
  );
}

/** VISIT-10: a session at a facility, with no client. Opens its own screen to check in and out. */
function SessionRow({ s, w }: { s: FacilitySession; w: Words }) {
  const { t, f, terms } = w;
  return (
    <Link
      href={`/sessions/${s.id}`}
      className="flex min-h-14 w-full items-start gap-3 rounded-field px-1 py-2.5 hover:bg-base-200"
    >
      <span className={TIME}>{f.clock(s.scheduledStart.time)}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">{s.facility.name}</span>
        <span className="text-sm text-secondary">
          {terms.service[s.service]}
          {s.topic ? ` · ${s.topic}` : ""}
        </span>
      </span>
      {s.status === "in_progress" && <StateLabel text={t.state.inProgress} tone="muted" />}
      {s.status === "done" && <StateLabel text={t.state.done} tone="ok" />}
      <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0 text-secondary" />
    </Link>
  );
}

/**
 * A visit's state, left out while it is only scheduled: that is every later
 * visit, so it says nothing. A scheduled visit whose client moved says so instead.
 */
function Shown({ v, w, moved = false }: { v: VisitSummary; w: Words; moved?: boolean }) {
  if (v.status === "scheduled") {
    return moved ? (
      <Badge color="warning" variant="soft" className="shrink-0">
        {w.t.home.newAddress}
      </Badge>
    ) : null;
  }
  return <StateLabel {...visitState(v, w.t.state)} />;
}
