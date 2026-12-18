import type { Metadata } from "next";
import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Breadcrumb, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { CrisisClient, PlanSectionTemplate, PlanStep } from "@tendline/contracts";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import { initials } from "@tendline/ui";
import { AlertTriangle, Siren } from "@tendline/ui/icons";
import { listStaff } from "@/app/individuals/data";
import { SectionBody } from "@/app/plans/plan-record";
import { redirect } from "next/navigation";
import { roleCan } from "@tendline/contracts";
import { NO_ACCESS_PATH } from "@/lib/api";
import { currentUser } from "@/lib/session";
import { fullName } from "@/lib/clients";
import { received } from "@/lib/crisis";
import { getWords } from "@/lib/lang";
import { CallForm } from "../call-form";
import { crisisClient, crisisClients, onCallWeek } from "../data";
import { PickClient } from "../pick-client";

// The tab title stays generic: the client's name is PHI and browser history keeps titles.
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.crisis.call.title };
}

const empty = (v: unknown) => v === undefined || (Array.isArray(v) ? v.length === 0 : String(v).trim() === "");

/** CRISIS-02 and CRISIS-03: the call form in crisis mode, with the client's plan steps pinned beside it and the rest of the plan under them. */
export default async function LogCallPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await currentUser();
  const { lang, t, terms, f } = await getWords();
  const w = t.office.crisis.call;
  // Owner and Operations read the log but don't take calls.
  if (!roleCan(user?.roles ?? [], "crisis_log", "write")) redirect(NO_ACCESS_PATH);
  const id = (await searchParams).client;
  const [screen, week] = await Promise.all([id ? crisisClient(id) : null, onCallWeek()]);

  if (!screen) {
    const clients = await crisisClients();
    return (
      <div className="flex flex-col gap-6">
        <Breadcrumb>
          <li><Link href="/crisis">{t.office.crisis.title}</Link></li>
          <li><span aria-current="page">{w.title}</span></li>
        </Breadcrumb>
        <header className="flex flex-col gap-1">
          <h1>{w.title}</h1>
          <p className="max-w-prose text-secondary">{w.pickText}</p>
        </header>
        <Card className="max-w-xl">
          <CardBody>
            <PickClient clients={clients} />
          </CardBody>
        </Card>
      </div>
    );
  }

  const staff = (await listStaff()).map((s) => ({ id: s.id, name: s.name }));
  // CRISIS-02: the steps on the H.E.L.P. card (else the plan's first steps), pinned to tick what was tried. Saved by title, so each title once.
  const sections = screen.plan?.sections.filter((s) => s.kind === "steps") ?? [];
  const stepsSection = sections.find((s) => s.onCard) ?? sections[0];
  const seen = new Set<string>();
  const steps = ((stepsSection ? screen.plan!.content[stepsSection.key] : undefined) as PlanStep[] | undefined ?? [])
    .map((x) => ({ title: x.title.trim(), do: x.do, say: x.say }))
    .filter((x) => x.title && !seen.has(x.title) && seen.add(x.title));
  const c = screen.client;
  return (
    <article aria-labelledby="call-title" className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/crisis">{t.office.crisis.title}</Link></li>
        <li><span aria-current="page">{w.title}</span></li>
      </Breadcrumb>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 id="call-title">{w.about(fullName(c))}</h1>
          <p className="text-secondary">
            {c.uci ? `UCI ${c.uci} · ` : ""}
            {week.now ? w.onCall(week.now.staff.name) : t.office.crisis.nobody}
          </p>
        </div>
        <Link href="/crisis/new" className="btn">{w.change}</Link>
      </header>

      <CallForm
        clientId={c.id}
        initials={initials(null, fullName(c))}
        staff={staff}
        onCall={staff.some((s) => s.id === user?.id) ? user!.id : (week.now?.staff.id ?? null)}
        now={week.today}
        steps={steps}
        stepsTitle={stepsSection?.title ?? null}
        aside={screen.plan ? (steps.length > 0 ? <Danger t={t} /> : null) : <NoPlan t={t} />}
        more={
          <>
            {screen.plan && <PlanAtHand screen={screen} skip={stepsSection?.key ?? null} t={t} f={f} />}
            {screen.calls.length > 0 && (
              <Card>
                <CardBody className="gap-2">
                  <Heading level={2} size={5}>{w.lastCalls}</Heading>
                  <List>
                    {screen.calls.map((k) => (
                      <ListRow key={k.id} className="flex-col items-start gap-0.5 px-0 py-2">
                        <span className="font-semibold">{received(k.receivedAt, week.today.day, lang)} · {terms.crisisOutcome[k.outcome]}</span>
                        <span className="text-secondary">{k.situation}</span>
                      </ListRow>
                    ))}
                  </List>
                </CardBody>
              </Card>
            )}
          </>
        }
      />
    </article>
  );
}

/** CRISIS-03: under the pinned steps, so the line between coaching and sending help is always in view. */
function Danger({ t }: { t: StaffWords }) {
  const w = t.office.crisis.call;
  return (
    <Alert color="error" variant="soft">
      <Siren aria-hidden />
      <AlertContent>
        <AlertTitle>{w.dangerTitle}</AlertTitle>
        <AlertDescription>{w.dangerText}</AlertDescription>
      </AlertContent>
    </Alert>
  );
}

/** CRISIS-03: no final plan to follow. */
function NoPlan({ t }: { t: StaffWords }) {
  const w = t.office.crisis.call;
  return (
    <Alert color="warning" variant="soft">
      <AlertTriangle aria-hidden />
      <AlertContent>
        <AlertTitle>{w.noPlan}</AlertTitle>
        <AlertDescription>
          {w.noPlanText} <Link href="/plans" className="link">{w.startPlan}</Link>.
        </AlertDescription>
      </AlertContent>
    </Alert>
  );
}

/** CRISIS-03: the rest of the client's final plan, section by section, as staff read it during a call. The pinned steps are not repeated. */
function PlanAtHand({ screen, skip, t, f }: { screen: CrisisClient; skip: string | null; t: StaffWords; f: StaffFormat }) {
  const w = t.office.crisis.call;
  const plan = screen.plan!;
  const sections = plan.sections.filter((s: PlanSectionTemplate) => s.key !== skip && !empty(plan.content[s.key]));
  return (
    <Card>
      <CardBody className="gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-col">
            <Heading level={2} size={5}>{plan.title}</Heading>
            <span className="text-secondary">
              {w.finalSince(plan.version, plan.finalOn ? f.date(plan.finalOn) : null)}
            </span>
          </div>
          <Link href={`/plans/${plan.id}`} className="link link-primary font-semibold">{w.openPlan}</Link>
        </div>
        {sections.map((s) => (
          <div key={s.key} className="flex flex-col gap-2">
            <Heading level={3} size={6}>{s.title}</Heading>
            <SectionBody section={s} value={plan.content[s.key]!} previous={null} previousVersion={null} />
          </div>
        ))}
      </CardBody>
    </Card>
  );
}
