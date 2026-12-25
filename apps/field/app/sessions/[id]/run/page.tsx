import { notFound, redirect } from "next/navigation";
import { tilesFromEnv } from "@tendline/adapter-map";
import type { MySession } from "@tendline/contracts";
import { AppBar } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { PageCrumbs } from "@/components/record-parts";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { SessionScreen } from "../session-screen";

export async function generateMetadata() {
  return { title: (await getWords()).t.session.title };
}

/** VISIT-10, D-152: a session at a facility while it runs, a working screen with End session in its footer. Before and after, it is read in the side panel. */
export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await api(`/me/facility-sessions/${id}`);
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /me/facility-sessions/:id failed with ${res.status}`);
  const mine = (await res.json()) as MySession;
  if (mine.session.status !== "in_progress") redirect(`/sessions/${id}`);
  const { t } = await getWords();
  const title = t.session.titleInProgress;
  return (
    <>
      <AppBar start={<BackLink href="/" label={t.session.backToToday} className="lg:hidden" />} crumb={<PageCrumbs items={[{ label: t.home.title, href: "/" }, { label: title }]} />} title={title} />
      <SessionScreen mine={mine} tiles={tilesFromEnv(process.env)} />
    </>
  );
}
