import { notFound } from "next/navigation";
import type { UnloggedVisits } from "@tendline/contracts";
import { getServiceLogTemplates } from "@/app/settings/service-log-templates/data";
import { visitOptions } from "@/app/visits/data";
import { PageModal } from "@/components/page-modal";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { LOGS, type AddLogStart } from "@/lib/service-logs";
import { readerToday } from "@/lib/zone";
import { AddLogForm } from "./new/add-log-form";

/** The booked visits whose time passed and nobody checked into. */
async function unlogged(): Promise<UnloggedVisits> {
  const res = await api("/service-logs/unlogged");
  if (!res.ok) throw new Error(`GET /service-logs/unlogged failed with ${res.status}`);
  return (await res.json()) as UnloggedVisits;
}

/** VISIT-30 (D-146, D-152): Add service log in its modal. `asked` is what the address says to start from, ids only; one that is not on file is left out. */
export async function AddLog({ asked }: { asked: Record<string, string | undefined> }) {
  const [can, { t }, today] = await Promise.all([rights(), getWords(), readerToday()]);
  if (!can.schedule) notFound();
  const [options, { visits }, { templates }] = await Promise.all([visitOptions(), unlogged(), getServiceLogTemplates()]);
  const start: AddLogStart = {
    visit: visits.find((v) => v.id === asked.visit)?.id,
    client: options.clients.some((c) => c.id === asked.client) ? asked.client : undefined,
    staff: options.staff.some((s) => s.id === asked.staff) ? asked.staff : undefined,
    center: asked.center,
    facility: options.facilities.some((x) => x.id === asked.facility) ? asked.facility : undefined,
  };
  const w = t.serviceLogs;
  return (
    <PageModal back={LOGS} title={w.add} sub={w.form.lede}>
      <AddLogForm options={options} unlogged={visits} templates={templates} start={start} today={today} canEditTemplate={can.settings} />
    </PageModal>
  );
}
