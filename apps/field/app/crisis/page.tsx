import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, Card, CardBody } from "@wizeworks/silicaui-react";
import { CircleCheck, PhoneCall } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { getBranding } from "@/lib/api";
import { signedIn } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { crisisClients, onCallNow } from "./data";
import { PickClient } from "./pick-client";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.crisis.title };
}

/** CRISIS-02: start a call log. Who is on call now, then the client the call is about. */
export default async function CrisisPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const saved = (await searchParams).saved === "1";
  const [clients, week, me, branding, { t, f }] = await Promise.all([crisisClients(), onCallNow(), signedIn(), getBranding(), getWords()]);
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

        <div className="min-w-0 lg:order-1">
          <PickClient clients={clients} />
        </div>
        </div>
      </main>
    </>
  );
}
