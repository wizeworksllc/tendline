import { redirect } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { PlanStep } from "@tendline/contracts";
import { initials } from "@tendline/ui";
import { AlertTriangle, Siren } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { signedIn } from "@/lib/session";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { activeStaff, crisisClient, onCallNow, phoneCall } from "../data";
import { CallForm } from "./call-form";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.crisis.logTitle };
}

/** CRISIS-02, CRISIS-03: crisis mode. The band, the client's plan steps pinned beside the call log (first on a phone), then the call log. */
export default async function LogCallPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const id = params.client;
  const screen = id ? await crisisClient(id) : null;
  if (!screen) redirect("/crisis");
  const [week, staff, me, line, { t, terms, f }] = await Promise.all([onCallNow(), activeStaff(), signedIn(), phoneCall(params.call), getWords()]);

  const plan = screen.plan;
  const section = plan?.sections.find((s) => s.kind === "steps" && s.onCard);
  // Saved by title, so each title once.
  const seen = new Set<string>();
  const steps = ((section ? plan!.content[section.key] : undefined) as PlanStep[] | undefined ?? []).filter(
    (x) => x.title.trim() && !seen.has(x.title.trim()) && seen.add(x.title.trim()),
  );

  return (
    <>
      <AppBar start={<BackLink href="/crisis" label={t.crisis.backToLine} />} title={t.crisis.logTitle} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <CallForm
          clientId={screen.client.id}
          initials={initials(null, clientName(screen.client))}
          me={me.id}
          staff={staff}
          now={week.today}
          phoneCall={line ?? undefined}
          steps={steps}
          stepsTitle={section?.title ?? null}
          contacts={screen.contacts.map((k) => ({ id: k.id, label: `${k.name} · ${k.detail || terms.contactRelationship[k.relationship]}` }))}
          intro={
            <Card>
              <CardBody className="gap-0.5">
                <span className="text-xl font-semibold">{clientName(screen.client)}</span>
                <span className="text-sm text-secondary">
                  {screen.client.uci ? t.crisis.uci(screen.client.uci) : t.crisis.noUci}
                  {screen.card ? ` · ${t.crisis.card(screen.card.shortCode)}` : ""}
                </span>
              </CardBody>
            </Card>
          }
          aside={
            steps.length > 0 ? (
              // Beside the steps, so the line between coaching and sending help is always in view.
              <Alert color="error" variant="soft">
                <Siren aria-hidden />
                <AlertContent>
                  <AlertTitle>{t.crisis.dangerTitle}</AlertTitle>
                  <AlertDescription>{t.crisis.dangerText}</AlertDescription>
                </AlertContent>
              </Alert>
            ) : (
              <Alert color="warning" variant="soft">
                <AlertTriangle aria-hidden />
                <AlertContent>
                  <AlertTitle>{t.crisis.noPlanTitle}</AlertTitle>
                  <AlertDescription>{t.crisis.noPlanText}</AlertDescription>
                </AlertContent>
              </Alert>
            )
          }
          more={
            screen.calls.length > 0 && (
              <Card>
                <CardBody className="gap-1 pb-2">
                  <Heading level={2} size={6}>{t.crisis.lastCalls}</Heading>
                  <List className="-mx-1">
                    {screen.calls.slice(0, 3).map((k) => (
                      <ListRow key={k.id} className="flex-col items-start gap-0.5 px-1 py-2.5">
                        <span className="font-semibold">
                          {f.label(f.shortDay(k.receivedAt.day))}, {f.clock(k.receivedAt.time)} · {terms.crisisOutcome[k.outcome]}
                        </span>
                        {k.concerns.length > 0 && <span className="text-sm">{k.concerns.map((c) => terms.crisisConcern[c]).join(", ")}</span>}
                        <span className="text-sm text-secondary">{k.situation}</span>
                      </ListRow>
                    ))}
                  </List>
                </CardBody>
              </Card>
            )
          }
        />
      </main>
    </>
  );
}
