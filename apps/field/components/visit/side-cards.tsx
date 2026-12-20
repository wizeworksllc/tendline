import Link from "next/link";
import { Button, Card, CardBody, List, ListRow } from "@wizeworks/silicaui-react";
import type { MyVisit, VisitCall } from "@tendline/contracts";
import { ChevronRight, Clock, MapPin, Navigation, Phone, ShieldAlert } from "@tendline/ui/icons";
import { LateLine, StateLabel, statusTone } from "@/components/state-label";
import { CardHead, ROWS_SHOWN } from "@/components/today/side-cards";
import { Fact, stopLine, stopName, type Words } from "@/components/today/top-card";
import { clientName } from "@/lib/format";
import { facilityMapHref } from "@/lib/places";
import type { Stop } from "@/lib/today";
import { tripRoute } from "@/lib/trip";
import { behaviorLast, goalLast, goalTarget } from "@/lib/visit-record";
import { FACTS, UnitsFact } from "./facts";
import { crisisPlanHref } from "./visit-bar";

/**
 * Before check-in: when to leave and the drive, or that it is late, or when it
 * starts; then the hours, the address and the units left. `stop` is the visit
 * on Today, when it is today.
 */
export function ReadyCard({ mine, stop, today, words, className }: { mine: MyVisit; stop: Stop | undefined; today: string; words: Words; className: string }) {
  const { t, f } = words;
  const v = mine.visit;
  const drive = stop?.drive;
  const address = mine.address && [mine.address.line, mine.address.city].filter(Boolean).join(", ");
  const line = drive && t.home.drive(f.duration(drive.minutes), f.miles(drive.miles));
  const big = v.late
    ? { text: t.home.late(f.clock(v.scheduledStart.time)), under: line }
    : v.scheduledStart.day !== today
      ? { text: f.label(f.dayTime(v.scheduledStart, today)), under: undefined }
      : drive
        ? { text: t.home.leaveBy(f.clock(drive.leaveBy)), under: line }
        : { text: t.home.startsAt(f.clock(v.scheduledStart.time)), under: mine.minutesFromStart < 0 ? t.visit.startsIn(f.duration(-mine.minutesFromStart)) : undefined };
  return (
    <Card className={`@container border-primary ${className}`}>
      <CardBody className="gap-4">
        <div className="flex flex-col gap-3 @md:flex-row @md:items-start @md:justify-between">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-2xl font-semibold tabular-nums md:text-3xl">{big.text}</span>
            {big.under && <span className="text-secondary">{big.under}</span>}
          </div>
          {/* A facility is a business, so its address may go to a map app. A client's home never does. */}
          {v.facility && address && (
            <a href={facilityMapHref(address!)} target="_blank" rel="noopener noreferrer" className="btn">
              <Navigation aria-hidden />
              {t.home.directions}
            </a>
          )}
        </div>
        <div className={FACTS}>
          <Fact icon={<Clock aria-hidden />}>{f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}</Fact>
          {address && <Fact icon={<MapPin aria-hidden />}>{address}</Fact>}
          <UnitsFact mine={mine} words={words} />
        </div>
      </CardBody>
    </Card>
  );
}

/** What there is to record, with its target and what it came to last time. */
export function WorkCard({ mine, words, className }: { mine: MyVisit; words: Words; className: string }) {
  const { t } = words;
  const rows = [
    ...mine.goals.map((g) => ({ key: g.goal.id, name: g.goal.name, how: goalTarget(g.goal, words), last: goalLast(g, mine.lastTime, words) })),
    ...mine.behaviors.map((b) => ({ key: b.behavior, name: b.behavior, how: t.visit.record.countEach, last: behaviorLast(b.behavior, mine.lastTime, words) })),
  ];
  if (!rows.length) return null;
  return (
    <Card className={className}>
      <CardBody className="gap-1">
        <CardHead title={t.visit.work} />
        <List>
          {rows.map((r) => (
            <ListRow key={r.key} className="items-center gap-4 px-0 py-3">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{r.name}</span>
                <span className="text-sm text-secondary">{r.how}</span>
              </span>
              {r.last && (
                <span className="flex shrink-0 flex-col items-end">
                  <span className="font-semibold tabular-nums">{r.last}</span>
                  <span className="text-sm text-secondary">{t.visit.lastTime}</span>
                </span>
              )}
            </ListRow>
          ))}
        </List>
      </CardBody>
    </Card>
  );
}

/** VISIT-20: the newest signed note about the person from before this visit, whoever wrote it. */
export function LastVisitCard({ mine, words: { t, f, terms }, className = "" }: { mine: MyVisit; words: Words; className?: string }) {
  const n = mine.lastNote;
  if (!n) return null;
  const w = t.visit.last;
  return (
    <Card className={className}>
      <CardBody className="gap-2">
        <CardHead title={w.title} href={`/notes/${n.visitId}?from=/visits/${mine.visit.id}`} link={w.open} />
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold">{f.label(f.longDay(n.start.day))}</span>
          <StateLabel text={terms.visitStatus[n.status]} tone={statusTone(n.status)} size="sm" />
        </span>
        {n.words && <p className="line-clamp-4 text-sm">“{n.words}”</p>}
        <span className="text-sm text-secondary">{w.by(n.staff, n.minutes ? f.duration(n.minutes) : null)}</span>
        {n.total > 1 && (
          <Link href={`/individuals/${mine.visit.client.id}/notes`} className="link link-hover inline-flex min-h-7 items-center self-start text-sm font-semibold text-primary max-lg:min-h-11">
            {w.all(n.total)}
          </Link>
        )}
      </CardBody>
    </Card>
  );
}

/** Who to ring about the visit: the facility's desk, the BCBA, then the person's contacts. */
export function CallCard({ mine, words: { t, terms }, className = "" }: { mine: MyVisit; words: Words; className?: string }) {
  if (!mine.calls.length) return null;
  const w = t.visit.calls;
  const role = (c: VisitCall) => {
    if (c.kind !== "contact") return c.kind === "bcba" ? w.bcba : w.desk;
    const who = c.detail || terms.contactRelationship[c.relationship];
    return c.language === "en" ? who : w.speaks(who, terms.language[c.language]);
  };
  return (
    <Card className={className}>
      <CardBody className="gap-1">
        <CardHead title={w.title} {...(mine.calls.length > ROWS_SHOWN ? { href: `/individuals/${mine.visit.client.id}`, link: w.all(mine.calls.length) } : {})} />
        <List>
          {mine.calls.slice(0, ROWS_SHOWN).map((c) => (
            <ListRow key={c.name + c.phone} className="min-h-14 items-center gap-3 px-0 py-2">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{c.name}</span>
                <span className="text-sm text-secondary">{role(c)}</span>
              </span>
              <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} aria-label={w.call(c.name)} title={w.call(c.name)} className="btn btn-square">
                <Phone aria-hidden />
              </a>
            </ListRow>
          ))}
        </List>
      </CardBody>
    </Card>
  );
}

/** A phone's way to the crisis plan; from 768 px it is in the bar at the top. */
export function CrisisPlanButton({ mine, words: { t }, className = "" }: { mine: MyVisit; words: Words; className?: string }) {
  if (!mine.crisisPlanId) return null;
  return (
    <Button render={<Link href={crisisPlanHref(mine)} />} size="lg" className={`w-full md:hidden ${className}`}>
      <ShieldAlert aria-hidden />
      {t.home.crisisPlan}
    </Button>
  );
}

/** After check-out: the miles claimed and the money spent. Each opens the screen that changes them, until the note is signed (EXP-02, EXP-03). */
export function CostsCard({ mine, open, words: { t, f } }: { mine: MyVisit; open: boolean; words: Words }) {
  const v = mine.visit;
  const w = t.visit.costs;
  const href = `/visits/${v.id}/check-out`;
  const route = v.trip && (v.trip.from === "none" ? t.checkout.trip.firstVisit : tripRoute(v.trip, clientName(v.client), t.checkout.trip));
  const spent = v.expenses.reduce((sum, e) => sum + e.amountCents, 0);
  return (
    <Card>
      <CardBody className="gap-1">
        <CardHead title={w.title} />
        <List>
          {v.trip && (
            <ListRow className="items-center gap-4 px-0 py-2.5">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{v.trip.claimedMiles > 0 ? f.miles(v.trip.claimedMiles) : w.noMiles}</span>
                <span className="text-sm text-secondary">{route && v.trip.amountCents ? w.pays(route, f.money(v.trip.amountCents)) : route}</span>
              </span>
              {open && v.trip.from !== "none" && <Button render={<Link href={href} />} aria-label={`${t.checkout.trip.change}: ${t.checkout.trip.title}`}>{t.checkout.trip.change}</Button>}
            </ListRow>
          )}
          <ListRow className="items-center gap-4 px-0 py-2.5">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">{spent ? f.money(spent) : w.noExpenses}</span>
              {(spent > 0 || open) && <span className="text-sm text-secondary">{spent ? w.expenses(v.expenses.length) : w.kinds}</span>}
            </span>
            {open && <Button render={<Link href={`${href}?add=expense`} />} aria-label={t.checkout.expenses.add}>{w.add}</Button>}
          </ListRow>
        </List>
      </CardBody>
    </Card>
  );
}

/** The next stop today, a visit or a facility session, late or not, in the same words as Today. */
export function UpNextCard({ stop: s, words }: { stop: Stop | undefined; words: Words }) {
  if (!s) return null;
  const { t, f } = words;
  return (
    <Card>
      <CardBody className="gap-1">
        <CardHead title={t.checkout.upNext} href="/" link={t.visit.next.seeDay} />
        <List className="-mx-2">
          <ListRow className="row-link-host items-center gap-3 px-2 py-2">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <Link href={s.kind === "visit" ? `/visits/${s.id}` : `/sessions/${s.id}`} className="row-link font-semibold text-base-content no-underline">{stopName(s)}</Link>
              <span className="text-sm text-secondary">{t.visit.next.at(stopLine(s, words), f.clock(s.start.time))}</span>
              {s.place?.late ? (
                <LateLine text={t.home.late(f.clock(s.start.time))} />
              ) : (
                s.drive && <span className="text-sm font-semibold">{t.visit.next.leaveBy(f.clock(s.drive.leaveBy), f.duration(s.drive.minutes))}</span>
              )}
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
          </ListRow>
        </List>
      </CardBody>
    </Card>
  );
}
