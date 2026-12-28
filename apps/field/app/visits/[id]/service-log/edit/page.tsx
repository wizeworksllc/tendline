import { notFound, redirect } from "next/navigation";
import { VISIT_OPEN_STATUSES } from "@tendline/contracts";
import { PageModal } from "@/components/page-modal";
import { EditLogForm } from "@/components/service-logs/edit-log-form";
import { readLog } from "@/components/service-logs/open-log";
import { getServiceLogLocation } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { openLogHref } from "@/lib/service-logs";

export async function generateMetadata() {
  return { title: (await getWords()).t.serviceLogs.editTitle };
}

/** VISIT-26, VISIT-27, D-152: what was done, where and the miles, until the log is submitted; again when it is sent back. */
export default async function EditServiceLogPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [log, { t, f }] = await Promise.all([readLog(id), getWords()]);
  if (!log) notFound();
  const { visit: v, limits } = log.mine;
  if (!v.checkIn || !(VISIT_OPEN_STATUSES as readonly string[]).includes(v.status)) redirect(openLogHref(id));
  const place = await getServiceLogLocation(id);
  const range = v.checkOut ? f.clockRange(v.checkIn.time, v.checkOut.time) : f.clock(v.checkIn.time);
  return (
    <PageModal back={openLogHref(id)} title={t.serviceLogs.editTitle} sub={`${clientName(v.client)} · ${f.label(f.shortDay(v.checkIn.day))}, ${range}`}>
      <EditLogForm
        visitId={id}
        details={v.serviceLogDetails}
        form={v.serviceLogForm}
        kind={v.service.kind}
        location={place.location}
        facilities={place.facilities}
        // Miles close with the first submit; a visit sent back opens only what was written.
        trip={v.status === "in_progress" ? v.trip : null}
        flagPercent={limits.mileageFlagPercent}
      />
    </PageModal>
  );
}
