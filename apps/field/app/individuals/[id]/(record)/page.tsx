import Link from "next/link";
import { roleCan } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { Plus, ShieldCheck } from "@tendline/ui/icons";
import { getIncidents } from "@/app/incidents/data";
import { person, personGoals, personPlans, personVisits } from "@/app/individuals/data";
import { CallsSection } from "@/components/call-rows";
import { ComingVisits } from "@/components/individual/coming-visits";
import { GoalsTable } from "@/components/individual/goals-table";
import { HoursLeft } from "@/components/individual/hours-left";
import { PersonIncidents } from "@/components/individual/incidents-table";
import { NoCrisisPlanAlert, WhereToFind } from "@/components/individual/overview-cards";
import { PlansTable } from "@/components/individual/plans-table";
import { NoRows, OwedLogs, RecentLogs, RecentNotes, SHORT_ROWS, type Asked } from "@/components/record-lists/record-lists";
import { RecordColumns, RecordSection } from "@/components/record-parts";
import { allCalls, goalRows, quickCalls } from "@/lib/individual";
import { reportHref } from "@/lib/incidents";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";

/**
 * VISIT-23, D-161: the Overview: the coming visits, then the newest rows of each list with the way to its tab; beside
 * them from 62rem (after them below it) the hours used, where they are, who to call and the plans. The reader's own
 * service logs, the team's notes, and no money.
 */
export default async function OverviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const [k, me, words] = await Promise.all([person(id), signedIn(), getWords()]);
  const [visits, goals, plans, incidents] = await Promise.all([personVisits(id), k.counts.goals === null ? null : personGoals(id), k.counts.plans === null ? null : personPlans(id), getIncidents(id)]);
  const { t, lang } = words;
  const base = `/individuals/${id}`;
  const scope = { of: "client", id } as const;
  const { seeAll } = listPageWords(lang).record;
  const seen = (n: number, tab: string) => (n ? { href: `${base}/${tab}`, label: seeAll(n) } : null);
  return (
    <>
      <RecordColumns
        main={
          <>
            {plans && !k.crisisPlanId && <NoCrisisPlanAlert words={words} />}
            <ComingVisits id={id} visits={visits} all={asked.coming === "all"} book={roleCan(me.roles, "schedule", "write")} seeAll={seeAll(visits.coming.length)} words={words} />
            <RecentLogs scope={scope} allHref={`${base}/service-logs`} />
            <RecentNotes scope={scope} allHref={`${base}/notes`} />
            {goals && goals.items.length > 0 && (
              <RecordSection id="goals" title={t.clients.goals.title} all={seen(goals.items.length, "goals")} card={false}>
                <GoalsTable short id={id} goals={goalRows(goals.items, undefined).slice(0, SHORT_ROWS)} words={words} />
              </RecordSection>
            )}
            <RecordSection
              id="incidents"
              title={t.incidents.title}
              action={
                <Link href={reportHref(id)} scroll={false} className="btn btn-sm max-sm:min-h-11">
                  <Plus aria-hidden />
                  {t.clients.incidents.add}
                </Link>
              }
              all={seen(incidents.counts.all, "incidents")}
              card={false}
            >
              {incidents.items.length ? <PersonIncidents short id={id} items={incidents.items.slice(0, SHORT_ROWS)} words={words} /> : <NoRows icon={<ShieldCheck aria-hidden />} title={t.clients.incidents.none} text={t.clients.incidents.noneText} />}
            </RecordSection>
          </>
        }
        side={
          <>
            <HoursLeft units={k.units} words={words} />
            <WhereToFind k={k} words={words} />
            <CallsSection rows={quickCalls(k, words)} all={`${base}/profile`} total={allCalls(k, words).length} words={words} />
            {plans && plans.items.length + plans.coming.length > 0 && (
              <RecordSection id="plans" title={t.clients.plans.title} all={seen(plans.items.length + plans.coming.length, "plans")} card={false}>
                <PlansTable short={SHORT_ROWS} id={id} plans={plans} words={words} />
              </RecordSection>
            )}
          </>
        }
      />
      <OwedLogs scope={scope} logsHref={`${base}/service-logs`} />
    </>
  );
}
