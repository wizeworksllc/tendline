import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Card, CardBody, EmptyState, Heading, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import { PORTAL_GOAL_MONTHS, type PortalClient, type PortalGoal, type PortalGoals } from "@tendline/contracts";
import { goalValue } from "@tendline/ui/goal-value";
import { Target } from "@tendline/ui/icons";
import { LanguageLink, PAGE, TopBar } from "@/components/top-bar";
import { apiJson } from "@/lib/api";
import { longDay } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { FamilyGoalChart } from "./goal-chart";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.goals };
}

type Words = Awaited<ReturnType<typeof words>>;

/**
 * GOAL-06 (D-87): a family's goals, for each client they speak for: every active or met goal the
 * BCBA has not kept from them, with what is measured, the target and the staff app's chart of the
 * last six months, the value from each visit by its day. Read only. A facility contact gets Not
 * found, as Shifts does for anyone who is not a house manager. One column of goals on a phone and a
 * tablet; two side by side once the page is 64rem wide, so each chart keeps room for its days.
 */
export default async function GoalsPage() {
  const me = await signedIn();
  if (me.facility) notFound();
  const data = await apiJson<PortalGoals>("/portal/goals");
  if (!data) notFound();
  const w = await words(me);
  const { lang, t } = w;
  const other = lang === "en" ? "es" : "en";
  const many = me.clients.length > 1;

  return (
    <>
      <TopBar title={t.goals} language={<LanguageLink to={other} label={t.otherLanguage} back="/goals" />} />
      <main className={`${PAGE} flex flex-col gap-4 md:gap-5`}>
        <p className="max-w-prose md:text-lg">{t.goalsLede}</p>
        {data.items.length > 0 && <ChartKey t={t} />}
        {data.items.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState icon={<Target aria-hidden />} title={t.noGoals} description={t.noGoalsText} />
            </CardBody>
          </Card>
        ) : many ? (
          me.clients.map((c) => <ClientGoals key={c.id} client={c} goals={data.items.filter((g) => g.clientId === c.id)} today={data.today} w={w} />)
        ) : (
          <GoalList goals={data.items} level={2} today={data.today} w={w} />
        )}
      </main>
    </>
  );
}

/**
 * GOAL-06 (D-105): one key for every chart on the page, in words with a small drawing of each mark: a dot on the line
 * is one visit, the dashed line is the target, a dotted line is a day the goal changed. The period at the end.
 */
function ChartKey({ t }: { t: Words["t"] }) {
  const mark = "h-3 w-7 shrink-0 text-primary";
  return (
    <Card>
      <CardBody className="flex-row flex-wrap items-center gap-x-6 gap-y-2">
        <Heading level={2} size={6} className="text-sm">{t.goalsKeyTitle}</Heading>
        <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <li className="flex items-center gap-2">
            <svg aria-hidden viewBox="0 0 28 12" className={mark}>
              <line x1="0" x2="28" y1="6" y2="6" stroke="currentColor" strokeWidth="2" />
              <circle cx="14" cy="6" r="3.5" fill="currentColor" stroke="var(--color-base-100)" strokeWidth="1.5" />
            </svg>
            {t.goalsKeyDot}
          </li>
          <li className="flex items-center gap-2">
            <svg aria-hidden viewBox="0 0 28 12" className="h-3 w-7 shrink-0">
              <line x1="0" x2="28" y1="6" y2="6" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 4" />
            </svg>
            {t.goalsKeyTarget}
          </li>
          <li className="flex items-center gap-2">
            <svg aria-hidden viewBox="0 0 12 16" className="h-4 w-3 shrink-0 text-secondary">
              <line x1="6" x2="6" y1="0" y2="16" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 3" />
            </svg>
            {t.goalsKeyChange}
          </li>
        </ul>
        <span className="text-sm text-secondary md:ms-auto">{t.goalPeriod(PORTAL_GOAL_MONTHS)}</span>
      </CardBody>
    </Card>
  );
}

/** A family with more than one client: each client's name, then their goals. */
function ClientGoals({ client, goals, today, w }: { client: PortalClient; goals: PortalGoal[]; today: string; w: Words }) {
  const id = `goals-${client.id}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2 md:gap-3">
      <Heading level={2} size={5} id={id}>{client.name}</Heading>
      {goals.length ? <GoalList goals={goals} level={3} today={today} w={w} /> : <p className="text-secondary">{w.t.noGoals}</p>}
    </section>
  );
}

function GoalList({ goals, level, today, w }: { goals: PortalGoal[]; level: 2 | 3; today: string; w: Words }) {
  return (
    <div className="@container">
      <ul className="grid grid-cols-1 gap-4 @5xl:grid-cols-2 md:gap-5">
        {goals.map((g) => (
          <li key={g.id} className="flex">
            <GoalCard g={g} level={level} today={today} w={w} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One goal: its name and state, what is measured, the target, and the chart or a line saying there are no values yet. */
function GoalCard({ g, level, today, w: { lang, t, terms } }: { g: PortalGoal; level: 2 | 3; today: string; w: Words }) {
  return (
    <Card className="w-full">
      <CardBody className="gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <Heading level={level} size={6}>{g.name}</Heading>
            <p className="text-secondary">{g.measure}</p>
          </div>
          <Badge color={g.status === "met" ? "success" : "neutral"} variant="soft" className="shrink-0">
            {terms.goalStatus[g.status]}
          </Badge>
        </div>
        <MetadataList layout="stack" className="auto-cols-fr grid-flow-col grid-rows-[auto_auto] gap-x-6">
          <MetadataItem label={t.goalTarget}>{t.goalTargetLine(goalValue(g.target, g.method, terms), g.direction)}</MetadataItem>
          <MetadataItem label={t.goalMethod}>{t.goalCounted[g.method]}</MetadataItem>
        </MetadataList>
        {g.metOn && <p className="font-semibold">{t.goalMetOn(longDay(g.metOn, lang, today))}</p>}
        <div className="flex flex-col gap-2">
          <p className="text-sm text-secondary">{g.changes.some((c) => c.kind === "added" && c.on === g.from) ? t.goalSince(longDay(g.from, lang, today)) : t.goalPeriod(PORTAL_GOAL_MONTHS)}</p>
          {g.points.length ? <FamilyGoalChart goal={g} lang={lang} today={today} /> : <p className="text-secondary">{t.goalNoValues(PORTAL_GOAL_MONTHS)}</p>}
        </div>
      </CardBody>
    </Card>
  );
}
