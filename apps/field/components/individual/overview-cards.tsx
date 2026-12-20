// VISIT-23: the Overview tab's own cards.
import Link from "next/link";
import { tilesFromEnv } from "@tendline/adapter-map";
import { Alert, AlertActions, AlertContent, AlertDescription, AlertTitle, Button, Card, CardBody, List, ListRow } from "@wizeworks/silicaui-react";
import type { IncidentList, MyClient, MyClientGoals } from "@tendline/contracts";
import { ArrowRight, Car, ChevronRight, MapPin, Navigation, Pencil, Undo2 } from "@tendline/ui/icons";
import { kindName } from "@/app/incidents/kind";
import { CardHead } from "@/components/card-head";
import { PlaceMap } from "@/components/place-map";
import { LateLine, StateLabel } from "@/components/state-label";
import { ROWS_SHOWN } from "@/components/today/side-cards";
import { Fact, type Words } from "@/components/today/top-card";
import { addressText, goalHow, goalTrend, reviewerSaid } from "@/lib/individual";
import { facilityMapHref } from "@/lib/places";
import type { Stop } from "@/lib/today";
import { goalAmount } from "@/lib/visit-record";
import { TrendLine } from "./trend-line";

/** The reader's next visit with this person, or the one under way. `stop`: the same visit on Today, for the drive. */
export function NextVisitCard({ k, stop, words, className = "" }: { k: MyClient; stop: Stop | undefined; words: Words; className?: string }) {
  const { t, f, terms } = words;
  const w = t.clients;
  if (!k.next) {
    return (
      <Card className={className}>
        <CardBody className="gap-1">
          <CardHead title={w.next} href="/schedule" link={t.home.seeSchedule} />
          <span className="font-semibold">{w.noNext}</span>
          <span className="text-sm text-secondary">{w.noNextText}</span>
        </CardBody>
      </Card>
    );
  }
  const { visit: v, facility, first } = k.next;
  const now = v.status === "in_progress";
  const drive = now ? undefined : stop?.drive;
  return (
    <Card className={`@container border-primary ${className}`}>
      <CardBody className="gap-4 @xl:flex-row @xl:items-start @xl:justify-between @xl:gap-6">
        <div className="contents @xl:flex @xl:min-w-0 @xl:flex-col @xl:gap-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold text-secondary">{now ? w.underWay : first ? w.first : w.next}</span>
              <span className="text-2xl font-semibold tabular-nums md:text-3xl">{f.label(f.dayTime(v.scheduledStart, k.today))}</span>
            </h2>
            <span className="text-secondary">{w.serviceUntil(v.service.name, f.clock(v.scheduledEnd.time))}</span>
            {v.late && <LateLine text={t.home.late(f.clock(v.scheduledStart.time))} />}
          </div>
          <div className="flex flex-col gap-2 @max-xl:order-last @xl:flex-row @xl:flex-wrap @xl:gap-x-7">
            <Fact icon={<MapPin aria-hidden />}>{facility ?? terms.visitLocation[v.location]}</Fact>
            {drive && <Fact icon={<Car aria-hidden />}>{t.visit.next.leaveBy(f.clock(drive.leaveBy), t.home.driveTime(f.duration(drive.minutes)))}</Fact>}
          </div>
        </div>
        <Button render={<Link href={`/visits/${v.id}`} />} color="primary" size="lg" className="w-full shrink-0 @xl:w-auto @xl:px-6">
          <ArrowRight aria-hidden />
          {t.home.openVisit}
        </Button>
      </CardBody>
    </Card>
  );
}

/** APPR-03: the reader's own note the reviewer sent back, with what they wrote. */
export function SentBackAlert({ k, words: { t, f } }: { k: MyClient; words: Words }) {
  const back = k.sentBack;
  if (!back) return null;
  return (
    <Alert color="error" variant="soft" className="max-sm:flex-wrap">
      <Undo2 aria-hidden className="size-5 shrink-0" />
      <AlertContent className="max-sm:min-w-0 max-sm:flex-1 max-sm:basis-0">
        <AlertTitle>{t.clients.noteBack(f.shortDay(back.start.day))}</AlertTitle>
        {back.words && <AlertDescription className="line-clamp-3">{reviewerSaid({ by: back.by, words: back.words }, t)}</AlertDescription>}
      </AlertContent>
      <AlertActions className="max-sm:ms-0 max-sm:w-full">
        <Button render={<Link href={`/visits/${back.visitId}/note`} />} className="max-sm:min-h-11 max-sm:w-full">
          <Pencil aria-hidden />
          {t.clients.fixNote}
        </Button>
      </AlertActions>
    </Alert>
  );
}

/** CRISIS-01: nobody has written a crisis plan, so the page says what to do instead. */
export function NoCrisisPlanAlert({ words: { t } }: { words: Pick<Words, "t"> }) {
  return (
    <Alert color="warning" variant="soft">
      <AlertContent>
        <AlertTitle>{t.clients.noCrisisPlan}</AlertTitle>
        <AlertDescription>{t.clients.noCrisisPlanText}</AlertDescription>
      </AlertContent>
    </Alert>
  );
}

/** GOAL-04: how the goals worked on now are doing: the last value, where it was, and the line between them. */
export function GoalsCard({ id, goals, words, className = "" }: { id: string; goals: MyClientGoals; words: Words; className?: string }) {
  const { t, f } = words;
  const w = t.clients.goals;
  const active = goals.items.filter((g) => g.status === "active");
  return (
    <Card className={`@container ${className}`}>
      <CardBody className="gap-1">
        <CardHead title={w.title} {...(goals.items.length ? { href: `/individuals/${id}/goals`, link: active.length > ROWS_SHOWN ? t.visit.calls.all(active.length) : w.see } : {})} />
        {active.length === 0 && <p className="text-sm text-secondary">{w.noneText}</p>}
        <List>
          {active.slice(0, ROWS_SHOWN).map((g) => {
            const trend = goalTrend(g, words);
            return (
              <ListRow key={g.id} className="items-center gap-3 px-0 py-3 @xl:gap-6">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold">{g.name}</span>
                  <span className="text-sm text-secondary @md:hidden">{w.targetShort(goalAmount(g.method, g.target, words))}</span>
                  <span className="text-sm text-secondary @max-md:hidden">{goalHow(g, words)}</span>
                </span>
                {trend ? (
                  <>
                    {trend.then && <TrendLine points={trend.points} label={w.trend(g.name, trend.points.length, trend.then.amount, trend.now)} className="@max-md:hidden" />}
                    <span className="flex shrink-0 flex-col items-end text-right tabular-nums @md:w-40 @xl:w-48">
                      <span className="font-semibold">{trend.now}</span>
                      {trend.then && (
                        <span className="text-sm text-secondary">
                          {w.was(trend.then.amount)}
                          {" "}
                          <span className="whitespace-nowrap @max-md:hidden">{w.on(f.monthDay(trend.then.day))}</span>
                        </span>
                      )}
                    </span>
                  </>
                ) : (
                  <span className="shrink-0 text-sm text-secondary">{w.noValues}</span>
                )}
              </ListRow>
            );
          })}
        </List>
      </CardBody>
    </Card>
  );
}

/** QA-02: the newest incidents about the person. No card when there are none. */
export function IncidentsCard({ id, list, words: { t, f, terms, lang }, className = "" }: { id: string; list: IncidentList; words: Words; className?: string }) {
  if (!list.items.length) return null;
  const total = list.counts.all;
  return (
    <Card className={className}>
      <CardBody className="gap-1">
        <CardHead title={t.clients.incidents} {...(total > ROWS_SHOWN ? { href: `/incidents?client=${id}`, link: t.visit.calls.all(total) } : {})} />
        <List className="-mx-2">
          {list.items.slice(0, ROWS_SHOWN).map((x) => (
            <ListRow key={x.id} className="row-link-host min-h-14 items-center gap-3 px-2 py-2">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Link href={`/incidents?open=${x.id}`} className="row-link font-semibold text-base-content no-underline">{kindName(x.kind, lang, terms)}</Link>
                  <StateLabel text={x.reviewed ? t.incidents.reviewed : t.incidents.waiting} tone={x.reviewed ? "ok" : "muted"} size="sm" />
                </span>
                <span className="text-sm text-secondary">{f.label(f.longDay(x.occurredAt.day))}</span>
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
            </ListRow>
          ))}
        </List>
      </CardBody>
    </Card>
  );
}

/**
 * Where to find them: the home when the next visit is there, else the facility
 * they are at, else the home. The map is drawn in the app (PLAT-10). Only a
 * facility's address goes to a map app: it is a business.
 */
export function WhereCard({ k, words: { t }, className = "" }: { k: MyClient; words: Words; className?: string }) {
  const w = t.clients;
  const facility = k.next?.visit.location === "home" && !k.next.facility ? null : k.facility;
  const at = facility ?? k.home;
  const name = facility?.name ?? w.home;
  const address = addressText(at);
  return (
    <Card className={className}>
      <CardBody className="gap-3">
        <CardHead title={w.where} />
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold">{name}</span>
          <span className="text-sm text-secondary">{address || w.noAddress}</span>
        </div>
        {address && <PlaceMap tiles={tilesFromEnv(process.env)} point={at.point} label={w.map(name)} />}
        {facility && address && (
          <a href={facilityMapHref(address)} target="_blank" rel="noopener noreferrer" className="btn self-start">
            <Navigation aria-hidden />
            {t.home.directions}
          </a>
        )}
      </CardBody>
    </Card>
  );
}
