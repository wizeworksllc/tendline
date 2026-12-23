import type { Metadata } from "next";
import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, Card, CardBody, EmptyState, Heading } from "@wizeworks/silicaui-react";
import { roleCan, type OnCallShift, type OnCallWeek } from "@tendline/contracts";
import { AlertTriangle, ChevronLeft, ChevronRight, CircleCheck, PhoneCall } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { listStaff } from "@/app/individuals/data";
import { at, handoffs, phoneStart, rosterColumns, spanLines, weekLabel } from "@/lib/crisis";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { shiftDay } from "@/lib/visits";
import { CallsTable } from "./calls-table";
import { crisisClients, listCalls, onCallWeek } from "./data";
import { RosterDialog } from "./dialogs";
import { PickClient } from "./pick-client";
import { RosterMore } from "./roster-more";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.crisis.title };
}

/** CRISIS-01 to CRISIS-04: who is on call, the calls of the last days, and where to log a new one. */
export default async function CrisisPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const { lang, t } = await getWords();
  const w = t.office.crisis;
  const asked = raw.week && /^\d{4}-\d{2}-\d{2}$/.test(raw.week) ? raw.week : undefined;
  const roles = (await currentUser())?.roles ?? [];
  // The roster is a staff record: Owner and Operations set it.
  const canRoster = roleCan(roles, "staff_records", "write");
  // Owner and Operations read the log; the people who take calls write it.
  const canLog = roleCan(roles, "crisis_log", "write");
  const [week, recent, clients, team] = await Promise.all([
    onCallWeek(asked),
    listCalls({ view: "all", recent: true }),
    canLog ? crisisClients() : Promise.resolve([]),
    canRoster ? listStaff() : Promise.resolve([]),
  ]);
  const thisWeek = asked ? (await onCallWeek()).week : week.week;
  const today = week.today.day;
  const onCall = team.filter((s) => s.roles.includes("consultant") || s.roles.includes("bcba")).map((s) => ({ id: s.id, name: s.name }));
  const now = week.now;
  const open = recent.counts.open;

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={w.title}
        description={now ? w.onCallUntil(now.staff.name, at(now.end, lang)) : w.lede}
        actions={
          <>
            {canRoster && <RosterDialog key={week.week} week={week} staff={onCall} />}
            {canLog && (
              <Link href="/crisis/new" className="btn btn-primary">
                <PhoneCall aria-hidden />
                {w.logCall}
              </Link>
            )}
          </>
        }
      />

      {raw.logged && (
        <Alert color="success" variant="soft" role="status">
          <CircleCheck aria-hidden />
          <AlertContent>
            <AlertTitle>{w.logged}</AlertTitle>
            <AlertDescription>{w.loggedText}</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {!now && (
        <Alert color="error" variant="soft">
          <AlertTriangle aria-hidden />
          <AlertContent>
            <AlertTitle>{w.nobody}</AlertTitle>
            <AlertDescription>
              {w.nobodyText} {canRoster ? w.addShift : w.tellOwner}
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      <Roster week={week} thisWeek={thisWeek} />

      <div className={canLog ? "grid gap-page lg:grid-cols-[minmax(0,1fr)_22rem]" : "flex flex-col"}>
        <section aria-labelledby="recent" className="flex min-w-0 flex-col gap-3 @container">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Heading id="recent" size={5}>{w.recent}</Heading>
            <span className="flex flex-wrap gap-x-4">
              {open > 0 && (
                <Link href="/crisis/calls" className="link link-primary font-semibold">
                  {w.followUpsOpen(open)}
                </Link>
              )}
              <Link href="/crisis/calls?view=all" className="link link-primary font-semibold">{w.allCalls}</Link>
            </span>
          </div>
          {recent.items.length ? (
            <CallsTable items={recent.items} today={today} canMark={canLog} />
          ) : (
            <Card>
              <CardBody>
                <EmptyState icon={<PhoneCall aria-hidden />} title={w.noRecent} description={canLog ? w.noRecentLog : w.noRecentRead} />
              </CardBody>
            </Card>
          )}
        </section>

        {canLog && (
        <aside aria-labelledby="log">
          <Card>
            <CardBody className="gap-3">
              <Heading id="log" size={5}>{w.logCall}</Heading>
              <PickClient clients={clients} />
            </CardBody>
          </Card>
        </aside>
        )}
      </div>
    </div>
  );
}

/** CRISIS-01: the week's shifts and the gaps between them, in time order. */
async function Roster({ week, thisWeek }: { week: OnCallWeek; thisWeek: string }) {
  const { lang, t, f } = await getWords();
  const w = t.office.crisis;
  type Slot = { kind: "shift"; s: OnCallShift } | { kind: "gap"; s: OnCallWeek["gaps"][number] };
  const key = (x: Slot) => `${x.s.start.day}T${x.s.start.time}`;
  // A deactivated person's shift shows as the gap it is, naming who held it.
  const live = week.shifts.filter((s) => s.active);
  const slots: Slot[] = [...live.map((s): Slot => ({ kind: "shift", s })), ...week.gaps.map((s): Slot => ({ kind: "gap", s }))].sort((a, b) =>
    key(a).localeCompare(key(b)),
  );
  const stamp = (x: { day: string; time: string }) => `${x.day}T${x.time}`;
  // A deactivated person's shift, or the part of a leaver's shift past their last day (D-59).
  const leaveEnd = (s: OnCallShift) => (s.leavesOn ? `${shiftDay(s.leavesOn, 1)}T00:00` : null);
  const heldBy = (g: OnCallWeek["gaps"][number]) =>
    week.shifts.find((s) => (!s.active || (leaveEnd(s) && stamp(s.end) > leaveEnd(s)!)) && stamp(s.start) < stamp(g.end) && stamp(s.end) > stamp(g.start));
  const heldText = (s: OnCallShift) => (s.leavesOn ? w.wasLeaving(s.staff.name, f.date(s.leavesOn)) : w.wasOff(s.staff.name));
  const handoff = handoffs(live, lang);
  // A phone shows the shift on now and the next; the rest wait behind "See whole week".
  const first = phoneStart(slots.map((x) => x.s), week.today);
  const link = (monday: string) => (monday === thisWeek ? "/crisis" : `/crisis?week=${monday}`);
  return (
    <section aria-labelledby="roster" className="@container">
      <Card>
        <CardBody className="gap-4">
          {/* On a phone the heading takes its own line, and the dates share the next with the week arrows. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Heading id="roster" size={5} className="w-full @lg:w-auto">
              {w.roster(week.week === thisWeek ? w.thisWeekLower : weekLabel(week.week, lang))}
            </Heading>
            <span className="min-w-0 flex-1 text-secondary">
              {week.week === thisWeek ? weekLabel(week.week, lang) : ""}
              {handoff ? `${week.week === thisWeek ? " · " : ""}${handoff}` : ""}
            </span>
            <nav aria-label={w.rosterWeeks} className="ms-auto flex items-center gap-1">
              <Link href={link(shiftDay(week.week, -7))} className="btn btn-ghost btn-square btn-sm" aria-label={w.previousWeek}>
                <ChevronLeft aria-hidden />
              </Link>
              {week.week !== thisWeek && (
                <Link href="/crisis" className="btn btn-sm">{w.thisWeek}</Link>
              )}
              <Link href={link(shiftDay(week.week, 7))} className="btn btn-ghost btn-square btn-sm" aria-label={w.nextWeek}>
                <ChevronRight aria-hidden />
              </Link>
            </nav>
          </div>
          {slots.length ? (
            <RosterMore count={slots.length}>
              <ol className={rosterColumns(slots.length)}>
                {slots.map((x, i) => {
                  const current = x.kind === "shift" && week.now?.id === x.s.id;
                  const [from, to] = spanLines(x.s, lang, week.week);
                  return (
                    <li
                      key={`${x.kind}-${key(x)}`}
                      className={slots.length <= 2 || (i >= first && i < first + 2) ? "min-w-0" : "hidden min-w-0 group-data-[open]/roster:block @lg:block"}
                    >
                      <Card className={current ? "h-full border-primary" : "h-full"}>
                        <CardBody className="gap-0.5 p-3">
                          {/* Start, end, name: the same three lines on every card (CRISIS-01). */}
                          <span className="flex flex-col text-sm text-secondary">
                            <span className="whitespace-nowrap">{f.label(from)}</span>
                            <span className="whitespace-nowrap">{to}</span>
                          </span>
                          {x.kind === "shift" ? (
                            <>
                              <span className={x.s.past ? "truncate text-secondary" : "truncate font-semibold"} title={x.s.staff.name}>{x.s.staff.name}</span>
                              {x.s.leavesOn && !x.s.past && <span className="text-secondary">{w.lastDayOn(f.date(x.s.leavesOn))}</span>}
                            </>
                          ) : (
                            <>
                              <span className="truncate font-semibold">{w.nobodyOnCall}</span>
                              {heldBy(x.s) && <span className="text-secondary">{heldText(heldBy(x.s)!)}</span>}
                            </>
                          )}
                          {current && (
                            <Badge size="sm" color="success" variant="soft" className="mt-1 self-start">{w.onCallNow}</Badge>
                          )}
                          {x.kind === "gap" && (
                            <Badge size="sm" color="warning" variant="soft" className="mt-1 self-start whitespace-nowrap">
                              <AlertTriangle aria-hidden />
                              {w.needsSomeone}
                            </Badge>
                          )}
                        </CardBody>
                      </Card>
                    </li>
                  );
                })}
              </ol>
            </RosterMore>
          ) : (
            <p className="text-secondary">{w.noShifts}</p>
          )}
        </CardBody>
      </Card>
    </section>
  );
}
