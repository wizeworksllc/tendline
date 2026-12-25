import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";
import { visitOptions } from "../data";
import { ScheduleVisitForm } from "../dialogs";
import { scheduleBack, scheduleFrom } from "../schedule-link";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.visits.dialogs.scheduleTitle };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * VISIT-01 (D-131, form pages): book a visit. The address holds only what to start from (`?day=`, `?staff=`,
 * `?client=` as ids) and the screen it came from (`?from=`), never a name. Only those who schedule.
 */
export default async function ScheduleVisitPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [raw, can, { t }, today] = await Promise.all([searchParams, rights(), getWords(), readerToday()]);
  if (!can.schedule) notFound();
  const options = await visitOptions();
  const w = t.visits.dialogs;
  const client = options.clients.find((c) => c.id === raw.client);
  const staffId = options.staff.some((s) => s.id === raw.staff) ? raw.staff : undefined;
  const day = raw.day && DAY.test(raw.day) && raw.day > today ? raw.day : today;
  const from = scheduleFrom(raw.from);
  const back = scheduleBack({ client: client?.id, from });
  return (
    <PageModal back={back} title={w.scheduleTitle} sub={w.scheduleText}>
      <ScheduleVisitForm options={options} day={day} staffId={staffId} clientId={client?.id} back={back} />
    </PageModal>
  );
}
