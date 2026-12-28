import { PageNote } from "@tendline/ui/page-note";
import { AlertDescription } from "@wizeworks/silicaui-react";
import type { VisitOptions } from "@tendline/contracts";
import { visitFormWords } from "@tendline/i18n";
import { FormModalBody } from "@tendline/ui/form-modal";
import { PageModal } from "@/components/page-modal";
import { EditVisit } from "@/components/visits/edit-visit";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { myVisit } from "@/lib/visit";
import { canEditVisit, visitHref } from "@/lib/visits";
import { readerNow } from "@/lib/zone";
import { MissedForm } from "./missed-form";

export async function generateMetadata() {
  return { title: visitFormWords((await getWords()).lang).edit };
}

/**
 * VISIT-37 (D-170), SCHED-06 (D-126): Edit visit, the same form as Add visit, for one of the person's own visits: until
 * it starts, or until its log is submitted when its times were typed. ?missed=1: it was due and did not happen (D-169).
 */
export default async function EditVisitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ missed?: string }> }) {
  const [{ id }, { missed }] = await Promise.all([params, searchParams]);
  const [mine, now, { t, f, lang }] = await Promise.all([myVisit(id), readerNow(), getWords()]);
  const w = visitFormWords(lang);
  const v = mine.visit;
  const notHappened = missed === "1" && v.status === "scheduled";
  const when = `${f.label(f.longDay(v.scheduledStart.day))}, ${f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}`;
  if (notHappened) {
    return (
      <PageModal back={visitHref(id)} title={t.serviceLogs.notHappened} sub={`${clientName(v.client)} · ${when} · ${v.service.name}`}>
        <MissedForm visitId={id} />
      </PageModal>
    );
  }
  return (
    <PageModal back={visitHref(id)} title={w.edit} size="wide" fill>
      {canEditVisit(v) ? (
        <EditVisit options={await read<VisitOptions>("/visits/options")} visit={v} self={v.staff.id} now={{ day: now.slice(0, 10), time: now.slice(11) }} when={when} />
      ) : (
        <FormModalBody>
          <PageNote color="info">
            <AlertDescription>{w.notEditable}</AlertDescription>
          </PageNote>
        </FormModalBody>
      )}
    </PageModal>
  );
}
