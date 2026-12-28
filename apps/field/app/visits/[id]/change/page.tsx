import { PageNote } from "@tendline/ui/page-note";
import { AlertDescription } from "@wizeworks/silicaui-react";
import type { VisitOptions } from "@tendline/contracts";
import { FormModalBody } from "@tendline/ui/form-modal";
import { PageModal } from "@/components/page-modal";
import { api } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { myVisit } from "@/lib/visit";
import { readerToday } from "@/lib/zone";
import { ChangeForm } from "./change-form";
import { MissedForm } from "./missed-form";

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
 * authorization stay; the office gives a visit to someone else. D-152: a
 * modal: when and where, with Cancel and Save changes at its foot, and the way
 * to cancel the visit, which asks first. ?missed=1: it was due and did not happen (D-169).
 */
export default async function ChangeVisitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ missed?: string }> }) {
  const [{ id }, { missed }] = await Promise.all([params, searchParams]);
  const notHappened = missed === "1";
  const [mine, options, today, { t, f }] = await Promise.all([myVisit(id), bookingOptions(), readerToday(), getWords()]);
  const w = t.change;
  const v = mine.visit;
  const when = `${f.label(f.longDay(v.scheduledStart.day))}, ${f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}`;
  const name = clientName(v.client);
  const visit = `/visits/${id}`;
  return (
    <PageModal back={visit} title={notHappened ? t.serviceLogs.notHappened : w.title} sub={`${name} · ${when} · ${v.service.name}`}>
      {v.status !== "scheduled" ? (
        <FormModalBody>
          <PageNote color="info">
            <AlertDescription>{w.notChangeable}</AlertDescription>
          </PageNote>
        </FormModalBody>
      ) : notHappened ? (
        <MissedForm visitId={id} />
      ) : (
        <ChangeForm
          visit={v}
          facilities={options.facilities}
          times={options.clients.find((c) => c.id === v.client.id)?.times ?? []}
          timesZone={options.timesZone}
          today={today}
          lede={w.lede(v.authorization.number, f.date(v.authorization.startDate), f.date(v.authorization.endDate))}
          when={when}
        />
      )}
    </PageModal>
  );
}
