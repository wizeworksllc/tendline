import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { partnerTab, sessionLine } from "../../../../../partners";
import { MoveSessionForm } from "../../../../../session-dialogs";
import { oneSession, sessionPage } from "../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.facilities.changeTitle };
}

/** VISIT-10 (D-131, form pages): change a booked session. One whose day has passed is fixed instead. */
export default async function ChangeSessionPage({ params }: { params: Promise<{ id: string; sessionId: string }> }) {
  const [{ id, sessionId }, { lang, t }] = await Promise.all([params, getWords()]);
  const { facility: f, list, staff, open } = await sessionPage(id);
  const s = oneSession(list.items, sessionId);
  if (s.status !== "scheduled" || s.overdue) notFound();
  const w = t.settings.facilities;
  return (
    <PageModal back={partnerTab(f.id, "sessions")} title={w.changeTitle} sub={sessionLine(s, lang)}>
      <MoveSessionForm session={s} staff={staff} today={list.today} open={open} />
    </PageModal>
  );
}
