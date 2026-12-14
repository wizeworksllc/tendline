import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { LocalTime } from "@tendline/contracts";
import { AlertTriangle, ChevronRight, CircleCheck, PhoneCall, PhoneIncoming } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { getBranding } from "@/lib/api";
import { signedIn } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { myShifts, nextMonday, rosterRows } from "@/lib/on-call";
import { crisisClients, onCallNow, onCallWeek, phoneCall, phoneCalls } from "./data";
import { MoreToggle } from "./more-toggle";
import { PickClient } from "./pick-client";

/** A tel: address from a number as people write it. */
const tel = (n: string) => `tel:${n.replace(/[^\d+]/g, "")}`;

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.crisis.title };
}

/** CRISIS-02: start a call log. Who is on call now, then the client the call is about. */
export default async function CrisisPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const saved = params.saved === "1";
  const [clients, week, me, branding, line, logging, { t, f }] = await Promise.all([crisisClients(), onCallNow(), signedIn(), getBranding(), phoneCalls(), phoneCall(params.call), getWords()]);
  const today = week.today.day;
  const length = (seconds: number | null) => (seconds ? t.crisis.lineLength(Math.max(1, Math.ceil(seconds / 60))) : null);
  const shift = week.now;
  const mine = shift && shift.staff.id === me.id;
  // CRISIS-01 (F16): the person's own next shifts, from this week and next.
  const upcoming = myShifts([week, await onCallWeek(nextMonday(week.week))], me.id);
  const nextShift = upcoming.find((s) => s.id !== shift?.id) ?? null;
  const rows = rosterRows(week);
  const span = (start: LocalTime, end: LocalTime) => t.crisis.shiftSpan(f.label(f.dayTime(start, today)), end.day === start.day ? f.clock(end.time) : f.dayTime(end, today));
  const crisisNumber = branding?.crisisLineNumber ?? null;
  const office = branding?.supportPhone ?? null;
  // On a phone the roster shows the shift on now and the next; a computer shows the week.
  const ROSTER_PHONE = 2;
  const MY_SHIFTS = 3;

  return (
    <>
      <AppBar
        title={t.crisis.title}
        end={mine ? <Badge color="error" variant="soft">{t.crisis.onCallChip}</Badge> : undefined}
      />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 lg:pb-12 md:gap-5`}>
        {saved && (
          <Alert color="success" variant="soft" role="status">
            <CircleCheck aria-hidden />
            <AlertContent>
              <AlertTitle>{t.crisis.callSaved}</AlertTitle>
              <AlertDescription>{t.crisis.callSavedText}</AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {/* F16: a phone reads who is on call, then the client picker, then the shifts. A computer keeps the picker on the left. */}
        <div className="flex flex-col gap-4 md:gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Card className="lg:col-start-2 lg:row-start-1">
          <CardBody className="gap-3">
            <div className="flex items-center gap-3">
              <PhoneCall aria-hidden className="size-5 shrink-0 text-primary" />
              <div className="flex min-w-0 flex-col">
                <span className="font-semibold">
                  {mine ? t.crisis.youOnCall : shift ? t.crisis.onCall(shift.staff.name) : t.crisis.nobodyOnCall}
                </span>
                <span className="text-sm text-secondary">
                  {shift ? t.crisis.until(f.when(shift.end, week.today.day)) : t.crisis.officeLine}
                  {crisisNumber && <span className="whitespace-nowrap"> · {f.phone(crisisNumber)}</span>}
                </span>
              </div>
            </div>
            {/* The crisis number rings whoever is on call (integrations.md). Nobody calls themself. */}
            {shift && !mine && crisisNumber && (
              <a href={tel(crisisNumber)} aria-label={t.crisis.callPerson(shift.staff.name.split(" ")[0]!)} className="btn btn-primary min-h-11 self-start">
                <PhoneCall aria-hidden />
                {t.crisis.callOnCall}
              </a>
            )}
            {!mine && (
              <p className="text-sm">
                {t.crisis.youOffCall} {nextShift ? t.crisis.yourNextShift(f.dayTime(nextShift.start, today)) : t.crisis.noShiftsBooked}
              </p>
            )}
          </CardBody>
        </Card>

        <div className="flex min-w-0 flex-col gap-4 md:gap-5 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {logging ? (
            <Alert color="info" variant="soft">
              <PhoneIncoming aria-hidden />
              <AlertContent>
                <AlertTitle>{t.crisis.loggingCall(f.phone(logging.from), f.when(logging.receivedAt, today))}</AlertTitle>
                <AlertDescription>
                  {t.crisis.loggingCallText}{" "}
                  <Link href="/crisis" className="link font-semibold">{t.crisis.otherCall}</Link>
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
                    <Heading level={2} size={5}>{t.crisis.lineCalls}</Heading>
                    <p className="text-sm text-secondary">{t.crisis.lineCallsText}</p>
                  </div>
                  <List>
                    {line.items.map((call) => (
                      <ListRow key={call.id} className="relative">
                        <PhoneIncoming aria-hidden className="size-5 shrink-0 text-primary" />
                        <div className="flex min-w-0 grow flex-col">
                          <Link href={`/crisis?call=${call.id}`} className="font-semibold row-link">
                            {t.crisis.lineCall(f.phone(call.from), f.when(call.receivedAt, today))}
                          </Link>
                          <span className="text-sm text-secondary">
                            {[
                              call.state === "missed" ? t.crisis.lineMissed : call.state === "ringing" ? t.crisis.lineRinging : length(call.seconds),
                              call.routedTo ? t.crisis.lineRang(call.routedTo.name) : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </div>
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

        <div className="flex min-w-0 flex-col gap-4 md:gap-5 lg:col-start-2 lg:row-start-2">
        {/* CRISIS-01 (F16): the person's own shifts. Swaps are not built: the office changes the roster. */}
        <Card>
          <CardBody className="gap-3">
            <Heading level={2} size={5}>{t.crisis.yourShifts}</Heading>
            {upcoming.length ? (
              <MoreToggle count={upcoming.length} show={MY_SHIFTS} more={t.crisis.seeAll(upcoming.length)} less={t.crisis.showLess}>
                <List aria-label={t.crisis.yourShifts}>
                  {upcoming.map((s, i) => (
                    <ListRow key={s.id} className={`px-0 py-2${i >= MY_SHIFTS ? " hidden group-data-[open]/more:flex" : ""}`}>
                      <span className="min-w-0 grow">{span(s.start, s.end)}</span>
                      {s.id === shift?.id && <Badge size="sm" color="success" variant="soft" className="shrink-0">{t.crisis.onCallNow}</Badge>}
                    </ListRow>
                  ))}
                </List>
              </MoreToggle>
            ) : (
              <p className="text-secondary">{t.crisis.noShiftsBooked}</p>
            )}
            <p className="text-sm text-secondary">
              {t.crisis.swapLine}
              {office && (
                <>
                  {" "}
                  <a href={tel(office)} className="link font-semibold whitespace-nowrap">{f.phone(office)}</a>
                </>
              )}
            </p>
          </CardBody>
        </Card>

        {/* CRISIS-01 (F16): who the line rings for the rest of the week. */}
        <Card>
          <CardBody className="gap-3">
            <div className="flex flex-col gap-0.5">
              <Heading level={2} size={5}>{t.crisis.roster}</Heading>
              <p className="text-sm text-secondary">{t.crisis.rosterText}</p>
            </div>
            {rows.length ? (
              <MoreToggle count={rows.length} show={ROSTER_PHONE} more={t.crisis.seeWeek} less={t.crisis.showLess} wide>
                <List aria-label={t.crisis.roster}>
                  {rows.map((r, i) => {
                    const wait = i >= ROSTER_PHONE ? " hidden group-data-[open]/more:flex lg:flex" : "";
                    if (r.kind === "gap") {
                      return (
                        <ListRow key={`gap-${r.start.day}T${r.start.time}`} className={`flex-col items-start gap-0.5 px-0 py-2${wait}`}>
                          <span className="text-sm text-secondary">{span(r.start, r.end)}</span>
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{t.crisis.nobodyRow}</span>
                            <Badge size="sm" color="warning" variant="soft" className="whitespace-nowrap">
                              <AlertTriangle aria-hidden />
                              {t.crisis.unfilled}
                            </Badge>
                          </span>
                        </ListRow>
                      );
                    }
                    const s = r.shift;
                    return (
                      <ListRow key={s.id} className={`flex-col items-start gap-0.5 px-0 py-2${wait}`}>
                        <span className="text-sm text-secondary">{span(s.start, s.end)}</span>
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{s.staff.id === me.id ? t.crisis.you(s.staff.name) : s.staff.name}</span>
                          {week.now?.id === s.id && <Badge size="sm" color="success" variant="soft" className="whitespace-nowrap">{t.crisis.onCallNow}</Badge>}
                        </span>
                      </ListRow>
                    );
                  })}
                </List>
              </MoreToggle>
            ) : (
              <p className="text-secondary">{t.crisis.noRoster}</p>
            )}
          </CardBody>
        </Card>
        </div>
        </div>
      </main>
    </>
  );
}
