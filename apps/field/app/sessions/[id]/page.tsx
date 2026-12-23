import { notFound } from "next/navigation";
import { tilesFromEnv } from "@tendline/adapter-map";
import type { MySession } from "@tendline/contracts";
import { AppBar } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { PageCrumbs } from "@/components/record-parts";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { SessionScreen } from "./session-screen";

export async function generateMetadata() {
  return { title: (await getWords()).t.session.title };
}

/** VISIT-10: training or consulting at a facility. Check in, run it, check out: there is no note. D-131: a step of the day, so its way back is Today; Check in and End session stay in the footer. */
export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await api(`/me/facility-sessions/${id}`);
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /me/facility-sessions/:id failed with ${res.status}`);
  const mine = (await res.json()) as MySession;
  const { t } = await getWords();
  const title = mine.session.status === "in_progress" ? t.session.titleInProgress : t.session.title;
  return (
    <>
      <AppBar start={<BackLink href="/" label={t.session.backToToday} className="lg:hidden" />} crumb={<PageCrumbs items={[{ label: t.home.title, href: "/" }, { label: title }]} />} title={title} />
      <SessionScreen mine={mine} tiles={tilesFromEnv(process.env)} />
    </>
  );
}
