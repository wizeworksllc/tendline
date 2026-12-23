import { Alert, AlertDescription } from "@wizeworks/silicaui-react";
import type { VisitOptions } from "@tendline/contracts";
import { FormColumn, FormPage, FormSection } from "@/components/record-parts";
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
 * authorization stay; the office gives a visit to someone else. D-131: a form
 * page: when and where, with Cancel and Save changes at its foot, then
 * cancelling the visit, which asks first.
 */
export default async function ChangeVisitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [mine, options, today, { t, f }] = await Promise.all([myVisit(id), bookingOptions(), readerToday(), getWords()]);
  const w = t.change;
  const v = mine.visit;
  const when = `${f.label(f.longDay(v.scheduledStart.day))}, ${f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}`;
  const name = clientName(v.client);
  const visit = `/visits/${id}`;
  return (
    <FormPage
      crumbs={[{ label: t.home.title, href: "/" }, { label: name, href: visit }, { label: w.title }]}
      back={{ href: visit, label: w.back }}
      title={w.title}
      lede={
        <>
          <span className="block font-semibold text-base-content">{`${name} · ${when} · ${v.service.name}`}</span>
          {w.lede(v.authorization.number, f.date(v.authorization.startDate), f.date(v.authorization.endDate))}
        </>
      }
    >
      <FormColumn>
        {v.status !== "scheduled" ? (
          <Alert color="info" variant="soft">
            <AlertDescription>{w.notChangeable}</AlertDescription>
          </Alert>
        ) : (
          <>
            <FormSection id="when" title={w.when}>
              <ChangeForm visit={v} facilities={options.facilities} times={options.clients.find((c) => c.id === v.client.id)?.times ?? []} timesZone={options.timesZone} today={today} back={visit} />
            </FormSection>
            <FormSection id="cancel" title={w.cancelHeading}>
              <CancelForm visitId={id} later={v.series?.later ?? 0} when={when} />
            </FormSection>
          </>
        )}
      </FormColumn>
    </FormPage>
  );
}
