import { Alert, AlertDescription, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { VisitOptions } from "@tendline/contracts";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { api } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { myVisit } from "@/lib/visit";
import { readerToday } from "@/lib/zone";
import { CancelForm } from "./cancel-form";
import { ChangeForm } from "./change-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.change.title };
}

/** The facilities, and the individuals' times that suit (SCHED-04). */
async function bookingOptions(): Promise<VisitOptions> {
  const res = await api("/visits/options");
  if (!res.ok) throw new Error(`GET /visits/options failed with ${res.status}`);
  return (await res.json()) as VisitOptions;
}

/**
 * SCHED-06 (D-126): the person moves or cancels one of their own visits that
 * has not started, or it and its later repeats (SCHED-01). The client and the
 * authorization stay; the office gives a visit to someone else.
 */
export default async function ChangeVisitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [mine, options, today, { t, f }] = await Promise.all([myVisit(id), bookingOptions(), readerToday(), getWords()]);
  const w = t.change;
  const v = mine.visit;
  const when = `${f.label(f.longDay(v.scheduledStart.day))}, ${f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}`;
  return (
    <>
      <AppBar start={<BackLink href={`/visits/${id}`} label={w.back} />} title={w.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-4xl md:gap-5 lg:pb-12`}>
        <div className="flex flex-col gap-1">
          <Heading level={2} size={5}>{clientName(v.client)}</Heading>
          <p className="text-secondary">{`${when} · ${v.service.name}`}</p>
          <p className="max-w-prose text-sm text-secondary">{w.lede(v.authorization.number, f.date(v.authorization.startDate), f.date(v.authorization.endDate))}</p>
        </div>
        {v.status !== "scheduled" ? (
          <Alert color="info" variant="soft">
            <AlertDescription>{w.notChangeable}</AlertDescription>
          </Alert>
        ) : (
          <>
            <section aria-labelledby="when" className="flex flex-col gap-3">
              <Heading level={2} size={5} id="when">{w.when}</Heading>
              <Card>
                <CardBody>
                  <ChangeForm visit={v} facilities={options.facilities} times={options.clients.find((c) => c.id === v.client.id)?.times ?? []} timesZone={options.timesZone} today={today} />
                </CardBody>
              </Card>
            </section>
            <section aria-labelledby="cancel" className="flex flex-col gap-3">
              <Heading level={2} size={5} id="cancel">{w.cancelHeading}</Heading>
              <Card>
                <CardBody>
                  <CancelForm visitId={id} later={v.series?.later ?? 0} when={when} />
                </CardBody>
              </Card>
            </section>
          </>
        )}
      </main>
    </>
  );
}
