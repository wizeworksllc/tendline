import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertActions, AlertContent, AlertDescription, AlertTitle, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { MyClient, PlanDetail, PlanRow, PlanSectionTemplate, PlanSectionValue, PlanStep } from "@tendline/contracts";
import type { FieldWords, Lang, Terms } from "@tendline/i18n";
import { CallForHelp, type HelpPerson } from "@tendline/ui/call-for-help";
import { myClient } from "@/app/individuals/data";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { StepNumber } from "@/components/step-number";
import { api, getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";

// The tab title stays generic: a plan names its client, and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.visit.plan.full };
}

const isEmpty = (v: PlanSectionValue | undefined) => v === undefined || (Array.isArray(v) ? v.length === 0 : v.trim() === "");

/** A quote staff typed with or without its own quote marks, shown with one pair. */
const unquote = (text: string) => text.trim().replace(/^["“”]+|["“”]+$/g, "");

/** The agency's heading for a section, in Spanish when the template has it. */
const titleOf = (s: PlanSectionTemplate, lang: Lang) => (lang === "es" && s.es?.title) || s.title;

/** One line that says what a section holds, for the "In this plan" list. */
function summary(s: PlanSectionTemplate, v: PlanSectionValue, t: FieldWords["plan"]): string {
  if (s.kind === "text") {
    const text = (v as string).trim();
    return text.length > 90 ? `${text.slice(0, 88).trimEnd()}…` : text;
  }
  if (s.kind === "steps") return t.steps((v as PlanStep[]).length);
  if (s.kind === "rows") return (v as PlanRow[]).map((r) => r.label).join(", ");
  const items = v as string[];
  // Items can hold commas ("Loud, crowded rooms"), so never join them with one.
  return items.length === 1 ? items[0]! : t.andMore(items[0]!, items.length - 1);
}

/**
 * VISIT-15: the whole final plan, behind "Full plan" under the plan steps. A
 * consultant reads it only for their own clients (the API's client scope).
 * A phone reads the list of sections, then every section. From 1024 px the
 * sections are on the left; the calls and the list sit on the right, as tall as
 * they are, with no scroll of their own (page review P05).
 */
export default async function PlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const { id } = await params;
  const { from } = await searchParams;
  const [res, { lang, t, f, terms }] = await Promise.all([api(`/plans/${encodeURIComponent(id)}`), getWords()]);
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /plans/:id failed with ${res.status}`);
  const plan = (await res.json()) as PlanDetail;
  // CRISIS-01: a plan with steps for the H.E.L.P. card is followed in a crisis (the API's rule too),
  // so it opens with one-tap calls: the crisis line, 911 and the people to tell.
  const crisis = plan.sections.some((s) => s.onCard);
  const [branding, people] = crisis ? await Promise.all([getBranding(), myClient(plan.client.id)]) : [null, null];
  const shown = plan.sections.filter((s) => !isEmpty(plan.content[s.key]));
  // Back to where the person came from: a visit or the client. Only paths in this app.
  const back = from?.startsWith("/") && !from.startsWith("//") ? from : `/individuals/${plan.client.id}`;

  return (
    <>
      <AppBar start={<BackLink href={back} label={t.plan.back} />} title={plan.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <div className="flex flex-col gap-0.5">
          <span className="text-xl font-semibold">
            {plan.client.firstName} {plan.client.lastName}
          </span>
          <span className="text-sm text-secondary">
            {[plan.finalOn ? t.plan.finalSince(f.longDay(plan.finalOn)) : null, t.plan.version(plan.version)].filter(Boolean).join(" · ")}
          </span>
        </div>

        {plan.status !== "final" && (
          <Alert color="warning" variant="soft" className="max-sm:flex-col max-sm:items-start">
            <AlertContent>
              <AlertTitle>{t.plan.notFinal}</AlertTitle>
              <AlertDescription>{t.plan.notFinalText}</AlertDescription>
            </AlertContent>
            {plan.latestId && (
              <AlertActions>
                <Link href={`/plans/${plan.latestId}`} className="btn">
                  {t.plan.openLatest}
                </Link>
              </AlertActions>
            )}
          </Alert>
        )}

        <div className="flex flex-col gap-4 md:gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="flex flex-col gap-4 md:gap-5 lg:order-2">
            {crisis && <CallForHelp crisisLine={branding?.crisisLineNumber ?? null} people={helpPeople(people, t.plan, terms)} t={t.plan} />}
            <nav aria-labelledby="in-plan">
              <Card>
                <CardBody className="gap-1 pb-1">
                  <Heading id="in-plan" level={2} size={6}>
                    {t.plan.inThisPlan}
                  </Heading>
                  {/* On a tablet the list is short enough to read in two columns. */}
                  <ul className="grid md:grid-cols-2 md:gap-x-6 lg:grid-cols-1">
                    {shown.map((s) => (
                      <li key={s.key} className="border-t border-base-300 py-3 first:border-t-0 md:[&:nth-child(2)]:border-t-0 lg:[&:nth-child(2)]:border-t">
                        <a href={`#${s.key}`} className="flex min-h-11 flex-col justify-center gap-0.5 text-base-content no-underline">
                          <span className="font-semibold">{titleOf(s, lang)}</span>
                          <span className="line-clamp-2 text-sm text-secondary">{summary(s, plan.content[s.key]!, t.plan)}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            </nav>
          </div>

          <div className="flex min-w-0 flex-col gap-4 md:gap-5 lg:order-1">
            {shown.map((s) => (
              <Card key={s.key} id={s.key} className="scroll-mt-20 md:scroll-mt-24">
                <CardBody className="gap-2 md:gap-3">
                  <Heading level={2} size={6}>
                    {titleOf(s, lang)}
                  </Heading>
                  {/* Long lines are hard to read: the text keeps a reading width on a wide screen. */}
                  <div className="max-w-prose">
                    <SectionBody section={s} value={plan.content[s.key]!} t={t.plan} />
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}

function SectionBody({ section, value, t }: { section: PlanSectionTemplate; value: PlanSectionValue; t: FieldWords["plan"] }) {
  if (section.kind === "text") return <p className="whitespace-pre-line">{value as string}</p>;
  if (section.kind === "steps") {
    return (
      <ol className="flex flex-col gap-3">
        {(value as PlanStep[]).map((step, i) => (
          <li key={i} className="flex gap-3">
            <StepNumber n={i + 1} quiet />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-semibold">{step.title}</span>
              {step.do && (
                <span>
                  <span className="font-medium text-secondary">{t.stepDo}: </span>
                  {step.do}
                </span>
              )}
              {step.say && (
                <span>
                  <span className="font-medium text-secondary">{t.stepSay}: </span>“{unquote(step.say)}”
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
    );
  }
  if (section.kind === "rows") {
    return (
      <dl className="flex flex-col">
        {(value as PlanRow[]).map((row, i) => (
          <div key={i} className="flex flex-col gap-0.5 border-t border-base-300 py-2.5 first:border-t-0 first:pt-0 md:grid md:grid-cols-[12rem_minmax(0,1fr)] md:gap-4">
            <dt className="font-semibold">{row.label}</dt>
            <dd className="text-secondary">{row.detail}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <ul className="flex list-disc flex-col gap-1 pl-5">
      {(value as string[]).map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

/**
 * CRISIS-01: the people the consultant may call in a crisis: the client's shareable contacts and
 * the BCBA (the card itself is shared with the portal, @tendline/ui/call-for-help).
 */
function helpPeople(people: MyClient | null, t: FieldWords["plan"], terms: Terms): HelpPerson[] {
  if (!people) return [];
  return [
    ...people.contacts.map((p) => ({ key: p.id, name: p.name, role: p.detail || terms.contactRelationship[p.relationship], phone: p.phone })),
    { key: "bcba", name: people.bcba?.name ?? null, role: t.bcba, phone: people.bcba?.phone ?? null, missing: t.noBcba },
  ];
}
