import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { ChevronRight, CircleCheck, PhoneCall, PhoneIncoming } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { getBranding } from "@/lib/api";
import { signedIn } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { crisisClients, onCallNow, phoneCall, phoneCalls } from "./data";
import { PickClient } from "./pick-client";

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

        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Card className="lg:order-2">
          <CardBody className="flex-row items-center gap-3 py-3">
            <PhoneCall aria-hidden className="size-5 shrink-0 text-primary" />
            <div className="flex min-w-0 flex-col">
              <span className="font-semibold">
                {mine ? t.crisis.youOnCall : shift ? t.crisis.onCall(shift.staff.name) : t.crisis.nobodyOnCall}
              </span>
              <span className="text-sm text-base-content/70">
                {shift ? t.crisis.until(f.when(shift.end, week.today.day)) : t.crisis.officeLine}
                {branding?.crisisLineNumber && <span className="whitespace-nowrap"> · {branding.crisisLineNumber}</span>}
              </span>
            </div>
          </CardBody>
        </Card>

        <div className="flex min-w-0 flex-col gap-4 lg:order-1 md:gap-5">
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
                    <p className="text-sm text-base-content/70">{t.crisis.lineCallsText}</p>
                  </div>
                  <List>
                    {line.items.map((call) => (
                      <ListRow key={call.id} className="relative">
                        <PhoneIncoming aria-hidden className="size-5 shrink-0 text-primary" />
                        <div className="flex min-w-0 grow flex-col">
                          <Link href={`/crisis?call=${call.id}`} className="font-semibold after:absolute after:inset-0">
                            {t.crisis.lineCall(f.phone(call.from), f.when(call.receivedAt, today))}
                          </Link>
                          <span className="text-sm text-base-content/70">
                            {[
                              call.state === "missed" ? t.crisis.lineMissed : call.state === "ringing" ? t.crisis.lineRinging : length(call.seconds),
                              call.routedTo ? t.crisis.lineRang(call.routedTo.name) : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </div>
                        <ChevronRight aria-hidden className="size-4 shrink-0 text-base-content/50" />
                      </ListRow>
                    ))}
                  </List>
                </CardBody>
              </Card>
            )
          )}
          <PickClient clients={clients} call={logging?.id} />
        </div>
        </div>
      </main>
    </>
  );
}
