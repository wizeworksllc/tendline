import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { CHECKLISTS, type ChecklistKind } from "@tendline/contracts";
import { ListChecks } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { StatusTabs } from "@/components/status-tabs";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getSteps } from "@/app/staff/data";
import { MoveButtons, RemoveStepButton, StepDialog } from "./step-controls";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.onboarding.label };
}

/** STAFF-06: the agency's onboarding and offboarding steps, in order, each with who ticks it. */
export default async function OnboardingSettingsPage({ searchParams }: { searchParams: Promise<{ list?: string }> }) {
  const [{ t, terms }, can] = await Promise.all([getWords(), rights()]);
  if (!can.staff) notFound();
  const steps = await getSteps();
  const asked = (await searchParams).list;
  const list: ChecklistKind = CHECKLISTS.find((l) => l === asked) ?? "onboarding";
  const w = t.people.steps;
  const rows = steps[list];
  const href = (l: ChecklistKind) => (l === "onboarding" ? "/settings/onboarding" : `/settings/onboarding?list=${l}`);

  return (
    <SettingsPage title={t.shared.settingsNav.pages.onboarding.label} description={t.shared.settingsNav.pages.onboarding.summary}>
      <section aria-labelledby="steps-title" className="flex flex-col gap-3">
        <Heading level={2} size={5} id="steps-title" className="sr-only">{terms.checklist[list]}</Heading>
        <p className="max-w-prose text-secondary">{w.lede}</p>
        <StatusTabs label={t.people.checklists.title} tabs={CHECKLISTS.map((l) => ({ label: terms.checklist[l], href: href(l), current: l === list, count: steps[l].length }))}>
          <StepDialog list={list} />
        </StatusTabs>
        {rows.length ? (
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.step}</th>
                  <th scope="col">{w.who}</th>
                  <th scope="col" className="w-px"><span className="sr-only">{t.settings.actions}</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s, i) => (
                  <tr key={s.id}>
                    <th scope="row" className="font-normal">{s.title}</th>
                    <td data-label={w.who} className="whitespace-nowrap">{terms.checklistWho[s.who]}</td>
                    <td className="w-px whitespace-nowrap text-end">
                      <span className="inline-flex items-start gap-1">
                        <MoveButtons step={s} first={i === 0} last={i === rows.length - 1} />
                        <StepDialog list={list} step={s} />
                        <RemoveStepButton step={s} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<ListChecks aria-hidden />} title={w.empty} description={w.emptyText} />
            </CardBody>
          </Card>
        )}
        <p className="max-w-prose text-sm text-secondary">{w.changeNote}</p>
      </section>
    </SettingsPage>
  );
}
