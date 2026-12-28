import { notFound, redirect } from "next/navigation";
import { tilesFromEnv } from "@tendline/adapter-map";
import type { MySession } from "@tendline/contracts";
import { ViewPanel } from "@/components/view-panel";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { SessionScreen } from "../session-screen";

export async function generateMetadata() {
  return { title: (await getWords()).t.session.title };
}

/** VISIT-10, D-152: training or consulting at a facility, in the side panel: check in before it, what was recorded after it. While it runs it is a working screen (`/run`). */
export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await api(`/me/facility-sessions/${id}`);
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /me/facility-sessions/:id failed with ${res.status}`);
  const mine = (await res.json()) as MySession;
  if (mine.session.status === "in_progress") redirect(`/sessions/${id}/run`);
  const { t } = await getWords();
  return (
    <ViewPanel path={`/sessions/${id}`} back={`/visits/week?on=${mine.session.scheduledStart.day}`} title={t.session.title} sub={mine.session.facility.name}>
      <SessionScreen mine={mine} tiles={tilesFromEnv(process.env)} panel />
    </ViewPanel>
  );
}
