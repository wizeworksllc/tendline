import { redirect } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { PlanStep } from "@tendline/contracts";
import { AlertTriangle, Siren } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { PlanSteps } from "@/components/plan-steps";
import { signedIn } from "@/lib/session";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { activeStaff, crisisClient, onCallNow } from "../data";
import { CallForm } from "./call-form";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.crisis.logTitle };
}

/** CRISIS-02, CRISIS-03: the client's plan steps first, then the call log, saved from the footer. */
export default async function LogCallPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const id = (await searchParams).client;
  const screen = id ? await crisisClient(id) : null;
  if (!screen) redirect("/crisis");
  const [week, staff, me, { t, terms, f }] = await Promise.all([onCallNow(), activeStaff(), signedIn(), getWords()]);

  const plan = screen.plan;
  const section = plan?.sections.find((s) => s.kind === "steps" && s.onCard);
  const steps = section ? ((plan!.content[section.key] as PlanStep[] | undefined) ?? []) : [];

  return (
    <>
      <AppBar start={<BackLink href="/crisis" label={t.crisis.backToLine} />} title={t.crisis.logTitle} />
      <main className={`${PAGE} flex flex-col gap-4 pb-40 md:gap-5 lg:pb-12`}>
        {/* A phone reads one column: client, plan, call log, last calls.
            From 768 px the plan to follow stays in view on the left and the call log is on the right. */}
        <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:items-start md:gap-5 lg:gap-6">
        <div className="contents md:sticky md:top-20 md:flex md:max-h-[calc(100dvh-11rem)] md:flex-col md:gap-5 md:overflow-y-auto lg:top-6 lg:max-h-[calc(100dvh-7.5rem)]">
        <Card className="order-1">
          <CardBody className="gap-0.5 py-3">
            <span className="text-lg font-semibold">{clientName(screen.client)}</span>
            <span className="text-sm text-base-content/70">
              {screen.client.uci ? t.crisis.uci(screen.client.uci) : t.crisis.noUci}
              {screen.card ? ` · ${t.crisis.card(screen.card.shortCode)}` : ""}
            </span>
          </CardBody>
        </Card>

        {plan && steps.length > 0 ? (
          <div className="order-2 flex flex-col gap-4 lg:gap-5">
            <PlanSteps plan={{ version: plan.version, title: section!.title, steps }} />
            {/* Beside the steps, so the line between coaching and sending help is always in view. */}
            <Alert color="error" variant="soft">
              <Siren aria-hidden />
              <AlertContent>
                <AlertTitle>{t.crisis.dangerTitle}</AlertTitle>
                <AlertDescription>{t.crisis.dangerText}</AlertDescription>
              </AlertContent>
            </Alert>
          </div>
        ) : (
          <Alert color="warning" variant="soft" className="order-2">
            <AlertTriangle aria-hidden />
            <AlertContent>
              <AlertTitle>{t.crisis.noPlanTitle}</AlertTitle>
              <AlertDescription>{t.crisis.noPlanText}</AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {screen.calls.length > 0 && (
          <Card className="order-4">
            <CardBody className="gap-1 pb-2">
              <Heading level={2} size={6}>{t.crisis.lastCalls}</Heading>
              <List className="-mx-1">
                {screen.calls.slice(0, 3).map((k) => (
                  <ListRow key={k.id} className="flex-col items-start gap-0.5 px-1 py-2.5">
                    <span className="font-semibold">
                      {f.label(f.shortDay(k.receivedAt.day))}, {f.clock(k.receivedAt.time)} · {terms.crisisOutcome[k.outcome]}
                    </span>
                    {k.concerns.length > 0 && <span className="text-sm">{k.concerns.map((c) => terms.crisisConcern[c]).join(", ")}</span>}
                    <span className="text-sm text-base-content/70">{k.situation}</span>
                  </ListRow>
                ))}
              </List>
            </CardBody>
          </Card>
        )}
        </div>

        <div className="order-3 min-w-0">
          <CallForm clientId={screen.client.id} me={me.id} staff={staff} now={week.today} />
        </div>
        </div>
      </main>
    </>
  );
}
