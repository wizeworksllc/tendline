import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert, AlertContent, AlertDescription, Button } from "@wizeworks/silicaui-react";
import type { MyDay } from "@tendline/contracts";
import { CircleCheck, MapPin, Pencil, QrCode, ShieldAlert, UserRound } from "@tendline/ui/icons";
import { SidePanelBody, SidePanelFoot } from "@tendline/ui/side-panel";
import { PlanSteps } from "@/components/plan-steps";
import { AddLogLink } from "@/components/service-logs/add-log-link";
import { ViewPanel } from "@/components/view-panel";
import { CallCard, LastVisitCard, ReadyCard, WorkCard } from "@/components/visit/side-cards";
import { CrisisLine, crisisPlanHref, visitLine } from "@/components/visit/visit-bar";
import { api, getBranding } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { openLogHref } from "@/lib/service-logs";
import { dayStops } from "@/lib/today";
import { myVisit } from "@/lib/visit";
import { readerToday } from "@/lib/zone";

export async function generateMetadata() {
  return { title: (await getWords()).t.visit.title };
}

/**
 * VISIT-21, D-152: a visit before check-in, in the side panel: when to leave, the work, the plan, the last visit and
 * who to call, with Check in at its foot. While it runs it is a working screen (`/run`); after check-out it goes on as
 * its service log.
 */
export default async function VisitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; changed?: string }> }) {
  const [{ id }, { tab, changed }] = await Promise.all([params, searchParams]);
  const mine = await myVisit(id);
  const v = mine.visit;
  if (v.status === "in_progress" && !v.checkOut) redirect(`/visits/${id}/run${tab ? `?${new URLSearchParams({ tab })}` : ""}`);
  if (v.status !== "scheduled") redirect(openLogHref(id));
  const [branding, words, today] = await Promise.all([getBranding(), getWords(), readerToday()]);
  const { t } = words;
  const from = `/visits/${id}`;
  // Today's day says when to leave. A visit on another day has no drive yet.
  const dayRes = v.scheduledStart.day === today ? await api("/me/day") : null;
  const stop = dayRes?.ok ? dayStops((await dayRes.json()) as MyDay).find((s) => s.id === id) : undefined;
  return (
    <ViewPanel path={from} back={`/schedule?on=${v.scheduledStart.day}`} title={clientName(v.client)} sub={visitLine(mine, words)}>
      <SidePanelBody>
        {changed === "1" && (
          <Alert color="success" variant="soft" role="status">
            <CircleCheck aria-hidden />
            <AlertContent>
              <AlertDescription>{t.change.saved}</AlertDescription>
            </AlertContent>
          </Alert>
        )}
        <div className="flex flex-wrap gap-2 max-sm:*:min-h-11">
          <Link href={`/individuals/${v.client.id}`} className="btn">
            <UserRound aria-hidden />
            {t.home.openRecord}
          </Link>
          {mine.crisisPlanId && (
            <Link href={crisisPlanHref(mine)} className="btn">
              <ShieldAlert aria-hidden />
              {t.home.crisisPlan}
            </Link>
          )}
          <CrisisLine number={branding!.crisisLineNumber} label={t.home.crisisLine} />
        </div>
        <ReadyCard mine={mine} stop={stop} today={today} words={words} className="" />
        <LastVisitCard note={mine.lastNote} clientId={v.client.id} from={from} words={words} />
        <WorkCard mine={mine} words={words} className="" />
        {mine.plan && <PlanSteps plan={mine.plan} fullHref={`/plans/${mine.plan.id}?from=${from}`} />}
        <CallCard mine={mine} words={words} />
        <p className="text-sm text-secondary">{v.facility ? t.visit.noCardThere : t.visit.scanWhenThere(v.client.firstName)}</p>
      </SidePanelBody>
      <SidePanelFoot
        start={
          // SCHED-06: the person moves or cancels their own visit before it starts.
          <Link href={`/visits/${id}/change`} scroll={false} className="btn">
            <Pencil aria-hidden />
            {t.change.open}
          </Link>
        }
      >
        {/* VISIT-30: its time passed and nobody checked in. */}
        {(mine.minutesFromStart ?? 0) >= v.scheduledMinutes && <AddLogLink start={{ visit: id }} label={t.serviceLogs.add} primary={false} />}
        <Button render={<Link href={`/visits/${id}/check-in`} />} color="primary">
          {v.facility ? <MapPin aria-hidden /> : <QrCode aria-hidden />}
          {t.home.checkIn}
        </Button>
      </SidePanelFoot>
    </ViewPanel>
  );
}
