import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { partnerTab } from "../../../../partners";
import { ScheduleSessionForm } from "../../../../session-dialogs";
import { sessionPage } from "../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.facilities.schedule };
}

/** VISIT-10 (D-131, form pages): book training or consulting at a partner that is in use. */
export default async function ScheduleSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { t }] = await Promise.all([params, getWords()]);
  const { facility: f, list, staff, open } = await sessionPage(id);
  if (!f.active) notFound();
  const w = t.settings.facilities;
  const title = w.scheduleTitle(f.name);
  return (
    <PageModal back={partnerTab(f.id, "sessions")} title={title} sub={w.scheduleText}>
      <ScheduleSessionForm facility={f} staff={staff} today={list.today} open={open} />
    </PageModal>
  );
}
