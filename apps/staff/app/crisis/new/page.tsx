import type { Metadata } from "next";
import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Breadcrumb, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { CrisisClient, PlanSectionTemplate } from "@tendline/contracts";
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
import { formatDay } from "@/lib/format";
import { words } from "@/lib/words";
import { CallForm } from "../call-form";
import { crisisClient, crisisClients, onCallWeek } from "../data";
import { PickClient } from "../pick-client";

// The tab title stays generic: the client's name is PHI and browser history keeps titles.
export const metadata: Metadata = { title: "Log a call" };

const empty = (v: unknown) => v === undefined || (Array.isArray(v) ? v.length === 0 : String(v).trim() === "");

/** CRISIS-02 and CRISIS-03: the call form, with the client's plan and card beside it. */
export default async function LogCallPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await currentUser();
  const { lang } = await getWords();
  // Owner and Operations read the log but don't take calls.
  if (!roleCan(user?.roles ?? [], "crisis_log", "write")) redirect(NO_ACCESS_PATH);
  const id = (await searchParams).client;
  const [screen, week] = await Promise.all([id ? crisisClient(id) : null, onCallWeek()]);

  if (!screen) {
    const clients = await crisisClients();
    return (
      <div className="flex flex-col gap-5">
        <Breadcrumb>
          <li><Link href="/crisis">Crisis line</Link></li>
          <li><span aria-current="page">Log a call</span></li>
        </Breadcrumb>
        <header className="flex flex-col gap-1">
          <h1>Log a call</h1>
          <p className="max-w-prose text-secondary">Choose who the call is about. Their crisis plan opens beside the form, so it is at hand during the call.</p>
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
  const c = screen.client;
  return (
    <article aria-labelledby="call-title" className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/crisis">Crisis line</Link></li>
        <li><span aria-current="page">Log a call</span></li>
      </Breadcrumb>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 id="call-title">Call about {fullName(c)}</h1>
          <p className="text-secondary">
            {c.uci ? `UCI ${c.uci} · ` : ""}
            {week.now ? `${week.now.staff.name} is on call` : "Nobody is on call now"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Below xl the plan comes first, so the form is a long scroll away. */}
          <a href="#call-form" className="btn btn-primary xl:hidden">Go to the call log</a>
          <Link href="/crisis/new" className="btn">Change client</Link>
        </div>
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <section aria-labelledby="plan-h" className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-4 xl:order-2">
          <PlanAtHand screen={screen} />
          {screen.plan && (() => {
            const section = screen.plan.sections.find((s) => s.kind === "steps" && s.onCard);
            return section ? <HelpCard plan={screen.plan} section={section} branding={branding} /> : null;
          })()}
          {screen.calls.length > 0 && (
            <Card>
              <CardBody className="gap-2">
                <Heading size={5}>Last calls</Heading>
                <List>
                  {screen.calls.map((k) => (
                    <ListRow key={k.id} className="flex-col items-start gap-0.5 px-0 py-2">
                      <span className="font-semibold">{received(k.receivedAt, week.today.day, lang)} · {words.crisisOutcome[k.outcome]}</span>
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
              <Heading id="form-h" size={5}>The call</Heading>
              <CallForm clientId={c.id} staff={staff} onCall={staff.some((s) => s.id === user?.id) ? user!.id : (week.now?.staff.id ?? null)} now={week.today} />
            </CardBody>
          </Card>
        </section>
      </div>
    </article>
  );
}

/** CRISIS-03: the client's final plan, section by section, as staff read it during a call. */
function PlanAtHand({ screen }: { screen: CrisisClient }) {
  const plan = screen.plan;
  if (!plan) {
    return (
      <Alert color="warning" variant="soft">
        <AlertTriangle aria-hidden />
        <AlertContent>
          <AlertTitle id="plan-h">No final crisis plan</AlertTitle>
          <AlertDescription>
            This client has no signed plan to follow. Call 911 if anyone is in danger. After the call, ask their BCBA to <Link href="/plans" className="link">start a plan</Link>.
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
              v{plan.version}, final since {plan.finalOn ? formatDay(plan.finalOn) : "signing"}
            </span>
          </div>
          <Link href={`/plans/${plan.id}`} className="link link-primary font-semibold">Open the full plan</Link>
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
