import type { Metadata } from "next";
import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Breadcrumb, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { CrisisClient, PlanSectionTemplate, PlanStep } from "@tendline/contracts";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import { AlertTriangle } from "@tendline/ui/icons";
import { listStaff } from "@/app/clients/data";
import { HelpCard, SectionBody } from "@/app/plans/plan-record";
import { getBranding } from "@/lib/api";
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

/** CRISIS-02 and CRISIS-03: the call form, with the client's plan and card beside it. */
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
      <div className="flex flex-col gap-5">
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

  const [team, branding] = await Promise.all([listStaff(), getBranding()]);
  const staff = team.map((s) => ({ id: s.id, name: s.name }));
  // CRISIS-02: the plan's first steps section, as on the H.E.L.P. card, to tick what was tried.
  const stepsSection = screen.plan?.sections.find((s) => s.kind === "steps");
  const steps = stepsSection
    ? [...new Set(((screen.plan!.content[stepsSection.key] ?? []) as PlanStep[]).map((x) => x.title.trim()).filter(Boolean))]
    : [];
  const c = screen.client;
  return (
    <article aria-labelledby="call-title" className="flex flex-col gap-5">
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
        <div className="flex flex-wrap gap-2">
          {/* Below xl the plan comes first, so the form is a long scroll away. */}
          <a href="#call-form" className="btn btn-primary xl:hidden">{w.goForm}</a>
          <Link href="/crisis/new" className="btn">{w.change}</Link>
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <section aria-labelledby="plan-h" className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-4 xl:order-2">
          <PlanAtHand screen={screen} t={t} f={f} />
          {screen.plan && (() => {
            const section = screen.plan.sections.find((s) => s.kind === "steps" && s.onCard);
            return section ? <HelpCard plan={screen.plan} section={section} branding={branding} /> : null;
          })()}
          {screen.calls.length > 0 && (
            <Card>
              <CardBody className="gap-2">
                <Heading size={5}>{w.lastCalls}</Heading>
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
        </section>

        <section id="call-form" aria-labelledby="form-h" className="min-w-0 scroll-mt-4 xl:order-1">
          <Card>
            <CardBody className="gap-4">
              <Heading id="form-h" size={5}>{w.theCall}</Heading>
              <CallForm clientId={c.id} staff={staff} onCall={staff.some((s) => s.id === user?.id) ? user!.id : (week.now?.staff.id ?? null)} now={week.today} steps={steps} />
            </CardBody>
          </Card>
        </section>
      </div>
    </article>
  );
}

/** CRISIS-03: the client's final plan, section by section, as staff read it during a call. */
function PlanAtHand({ screen, t, f }: { screen: CrisisClient; t: StaffWords; f: StaffFormat }) {
  const w = t.office.crisis.call;
  const plan = screen.plan;
  if (!plan) {
    return (
      <Alert color="warning" variant="soft">
        <AlertTriangle aria-hidden />
        <AlertContent>
          <AlertTitle id="plan-h">{w.noPlan}</AlertTitle>
          <AlertDescription>
            {w.noPlanText} <Link href="/plans" className="link">{w.startPlan}</Link>.
          </AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  const sections = plan.sections.filter((s: PlanSectionTemplate) => !empty(plan.content[s.key]));
  return (
    <Card>
      <CardBody className="gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-col">
            <Heading id="plan-h" size={5}>{plan.title}</Heading>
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
