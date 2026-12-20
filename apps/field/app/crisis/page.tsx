import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { LocalTime } from "@tendline/contracts";
import { dial } from "@tendline/ui/call-for-help";
import { AlertTriangle, ChevronRight, CircleCheck, Phone, PhoneIncoming } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { CardHead } from "@/components/card-head";
import { RunningCall } from "@/components/crisis/running-call";
import { ROWS_SHOWN } from "@/components/today/side-cards";
import { getBranding } from "@/lib/api";
import { signedIn } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { myShifts, nextMonday, onCallRows } from "@/lib/on-call";
import { crisisClients, myCalls, onCallNow, onCallWeek, phoneCall, phoneCalls } from "./data";
import { CallRows } from "./call-rows";
import { MoreToggle } from "./more-toggle";
import { PickClient } from "./pick-client";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.crisis.title };
}

/** CRISIS-01, CRISIS-02: who the call is about, with who is on call and the reader's last calls beside it. */
export default async function CrisisPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const [clients, week, me, branding, line, logging, mine, words] = await Promise.all([
    crisisClients(), onCallNow(), signedIn(), getBranding(), phoneCalls(), phoneCall(params.call), myCalls(), getWords(),
  ]);
  const { t, f } = words;
  const w = t.crisis;
  const today = week.today.day;
  const shift = week.now;
  const onCall = shift?.staff.id === me.id;
  const nextWeek = await onCallWeek(nextMonday(week.week));
  const nextShift = myShifts([week, nextWeek], me.id).find((s) => s.id !== shift?.id) ?? null;
  const { rows, first } = onCallRows(week, nextWeek, me.id);
  const span = (start: LocalTime, end: LocalTime) => w.shiftSpan(f.label(f.dayTime(start, today)), end.day === start.day ? f.clock(end.time) : f.dayTime(end, today));
  const crisisNumber = branding?.crisisLineNumber ?? null;
  const office = branding?.supportPhone ?? null;
  const until = shift && f.when(shift.end, today);
  const lede = shift && onCall ? `${w.youUntil(until!)} ${t.home.callsRing}` : `${shift ? w.otherUntil(shift.staff.name, until!) : w.nobodyOnCall} ${nextShift ? w.yourNextShift(f.dayTime(nextShift.start, today)) : w.noShiftsBooked}`;

  return (
    <>
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <p className="-mt-1 text-sm text-secondary lg:-mt-5 lg:text-base">{lede}</p>
        <RunningCall me={me.id} inPage />
        {params.saved === "1" && (
          <Alert color="success" variant="soft" role="status">
            <CircleCheck aria-hidden />
            <AlertContent>
              <AlertTitle>{w.callSaved}</AlertTitle>
              <AlertDescription>{w.callSavedText}</AlertDescription>
            </AlertContent>
          </Alert>
        )}

        <div className="flex flex-col gap-4 md:gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <div className="flex min-w-0 flex-col gap-4 md:gap-5">
            {logging ? (
              <Alert color="info" variant="soft">
                <PhoneIncoming aria-hidden />
                <AlertContent>
                  <AlertTitle>{w.loggingCall(f.phone(logging.from), f.when(logging.receivedAt, today))}</AlertTitle>
                  <AlertDescription>
                    {w.loggingCallText}{" "}
                    <Link href="/crisis" className="link font-semibold">{w.otherCall}</Link>
                  </AlertDescription>
                </AlertContent>
              </Alert>
            ) : (
              line.on &&
              line.items.length > 0 && (
                // CRISIS-06: calls to the crisis number, waiting to be logged.
                <Card>
                  <CardBody className="gap-3">
                    <div className="flex flex-col gap-0.5">
                      <Heading level={2} size={6}>{w.lineCalls}</Heading>
                      <p className="text-sm text-secondary">{w.lineCallsText}</p>
                    </div>
                    <List className="-mx-2">
                      {line.items.map((call) => (
                        <ListRow key={call.id} className="row-link-host min-h-14 items-center gap-3 px-2 py-2">
                          <PhoneIncoming aria-hidden className="size-5 shrink-0 text-primary" />
                          <span className="flex min-w-0 flex-1 flex-col">
                            <Link href={`/crisis?call=${call.id}`} className="row-link font-semibold">
                              {w.lineCall(f.phone(call.from), f.when(call.receivedAt, today))}
                            </Link>
                            <span className="text-sm text-secondary">
                              {[
                                call.state === "missed" ? w.lineMissed : call.state === "ringing" ? w.lineRinging : call.seconds ? w.lineLength(Math.max(1, Math.ceil(call.seconds / 60))) : null,
                                call.routedTo ? w.lineRang(call.routedTo.name) : null,
                              ]
                                .filter(Boolean)
                                .join(". ")}
                            </span>
                          </span>
                          <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                        </ListRow>
                      ))}
                    </List>
                  </CardBody>
                </Card>
              )
            )}
            <PickClient clients={clients} call={logging?.id} />
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 md:items-start md:gap-5 lg:grid-cols-1">
            {/* CRISIS-01 (F16): who the line rings now and next, and the reader's own next shift; then the rest of the week. */}
            <Card>
              <CardBody className="gap-2">
                <CardHead title={w.onCall} />
                {rows.length ? (
                  <MoreToggle count={rows.length} show={first} more={w.seeWeek} less={w.showLess}>
                    <List aria-label={w.onCall}>
                      {rows.map((r, i) => {
                        const now = r.kind === "shift" && week.now?.id === r.shift.id;
                        const own = r.kind === "shift" && r.shift.staff.id === me.id;
                        const start = r.kind === "shift" ? r.shift.start : r.start;
                        return (
                          <ListRow key={`${r.kind}-${start.day}T${start.time}`} className={`min-h-12 items-center gap-3 px-0 py-2${i >= first ? " hidden group-data-[open]/more:flex" : ""}`}>
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="font-semibold">{r.kind === "gap" ? w.nobodyRow : own ? w.you : r.shift.staff.name}</span>
                              <span className="text-sm text-secondary">
                                {now ? f.label(w.untilWhen(until!)) : r.kind === "gap" ? span(r.start, r.end) : span(r.shift.start, r.shift.end)}
                              </span>
                            </span>
                            {now && <Badge color="success" variant="soft" className="shrink-0">{w.now}</Badge>}
                            {r.kind === "gap" && (
                              <Badge color="warning" variant="soft" className="shrink-0">
                                <AlertTriangle aria-hidden />
                                {w.unfilled}
                              </Badge>
                            )}
                            {/* The crisis number rings whoever is on call (integrations.md). Nobody calls themself. */}
                            {now && !own && crisisNumber && (
                              <a href={dial(crisisNumber)} aria-label={w.callPerson(r.shift.staff.name)} title={w.callPerson(r.shift.staff.name)} className="btn btn-square shrink-0">
                                <Phone aria-hidden />
                              </a>
                            )}
                          </ListRow>
                        );
                      })}
                    </List>
                  </MoreToggle>
                ) : (
                  <p className="text-secondary">{w.noRoster}</p>
                )}
                <p className="text-sm text-secondary">
                  {w.swapLine}
                  {office && (
                    <>
                      {" "}
                      <a href={dial(office)} className="link font-semibold whitespace-nowrap">{f.phone(office)}</a>
                    </>
                  )}
                </p>
              </CardBody>
            </Card>

            <Card>
              <CardBody className="gap-1">
                <CardHead title={w.yourCalls} {...(mine.counts.all > ROWS_SHOWN ? { href: "/crisis/calls", link: w.seeAll(mine.counts.all) } : {})} />
                {mine.items.length ? <CallRows calls={mine.items.slice(0, ROWS_SHOWN)} today={today} words={words} /> : <p className="text-secondary">{w.noCallsText}</p>}
              </CardBody>
            </Card>
          </div>
        </div>
      </main>
    </>
  );
}
