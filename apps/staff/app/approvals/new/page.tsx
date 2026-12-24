import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { UnloggedVisits } from "@tendline/contracts";
import { PageHeader } from "@tendline/ui/page-header";
import { getServiceLogTemplates } from "@/app/settings/service-log-templates/data";
import { visitOptions } from "@/app/visits/data";
import { PageCrumbs } from "@/components/record-parts";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { addLogBack, LOGS, type AddLogStart } from "@/lib/service-logs";
import { readerToday } from "@/lib/zone";
import { AddLogForm } from "./add-log-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.serviceLogs.add };
}

/** The booked visits whose time passed and nobody checked into. */
async function unlogged(): Promise<UnloggedVisits> {
  const res = await api("/service-logs/unlogged");
  if (!res.ok) throw new Error(`GET /service-logs/unlogged failed with ${res.status}`);
  return (await res.json()) as UnloggedVisits;
}

/** VISIT-30 (D-146): add a service log. The address holds what to start from, as ids only: the page it was opened on fills in what it knows. */
export default async function AddServiceLogPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [raw, can, { t }, today] = await Promise.all([searchParams, rights(), getWords(), readerToday()]);
  if (!can.schedule) notFound();
  const [options, { visits }, { templates }] = await Promise.all([visitOptions(), unlogged(), getServiceLogTemplates()]);
  const start: AddLogStart = {
    visit: visits.find((v) => v.id === raw.visit)?.id,
    client: options.clients.some((c) => c.id === raw.client) ? raw.client : undefined,
    staff: options.staff.some((s) => s.id === raw.staff) ? raw.staff : undefined,
    center: raw.center,
    facility: options.facilities.some((x) => x.id === raw.facility) ? raw.facility : undefined,
  };
  const w = t.serviceLogs;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.visits.approvals.title, href: LOGS }, { label: w.add }]} />
      <PageHeader title={w.add} description={w.form.lede} />
      <AddLogForm options={options} unlogged={visits} templates={templates} start={start} today={today} back={addLogBack({ ...start, client: raw.client ?? start.client })} canEditTemplate={can.settings} />
    </div>
  );
}
