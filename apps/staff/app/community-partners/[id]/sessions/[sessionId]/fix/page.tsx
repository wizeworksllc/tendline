import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { partnerPage, sessionLine } from "../../../../partners";
import { FixSessionForm } from "../../../../session-dialogs";
import { oneSession, sessionPage } from "../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.partners.fixing.title };
}

/**
 * VISIT-10 (D-111, D-131, form pages): what happened to a session nobody checked in to, or never checked out
 * of. Once fixed, an old To do link goes back to the partner.
 */
export default async function FixSessionPage({ params }: { params: Promise<{ id: string; sessionId: string }> }) {
  const [{ id, sessionId }, { lang, t }] = await Promise.all([params, getWords()]);
  const { facility: f, list } = await sessionPage(id);
  const s = oneSession(list.items, sessionId);
  if (!s.overdue) redirect(`${partnerPage(f.id)}#partner-sessions`);
  const w = t.office.partners.fixing;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.settings.facilities.list, href: "/community-partners" }, { label: f.name, href: partnerPage(f.id) }, { label: w.title }]} />
      <PageHeader title={w.title} description={sessionLine(s, lang)} />
      <FixSessionForm session={s} today={list.today} />
    </div>
  );
}
