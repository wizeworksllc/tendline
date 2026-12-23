import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";
import { visitOptions } from "../data";
import { ScheduleVisitForm } from "../dialogs";
import { SCHEDULE_FROM, scheduleBack, scheduleFrom } from "../schedule-link";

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
  const crumbs = client
    ? [
        { label: t.clients.list.title, href: "/individuals" },
        { label: `${client.firstName} ${client.lastName}`, href: back },
      ]
    : [{ label: back === SCHEDULE_FROM.today ? t.visits.today.title : t.visits.visits.title, href: back }];
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[...crumbs, { label: w.scheduleTitle }]} />
      <PageHeader title={w.scheduleTitle} description={w.scheduleText} />
      <ScheduleVisitForm options={options} day={day} staffId={staffId} clientId={client?.id} back={back} />
    </div>
  );
}
