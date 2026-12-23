import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { CHECKLISTS, type ChecklistKind, type ChecklistStep } from "@tendline/contracts";
import { ListChecks } from "@tendline/ui/icons";
import { SettingsSection } from "@/components/settings/section";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getSteps } from "@/app/staff/data";
import { MoveButtons, RemoveStepButton, StepDialog } from "./step-controls";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.onboarding.label };
}

/**
 * STAFF-06: the agency's onboarding and offboarding steps, in order, each with
 * who ticks it. One list each (D-132); a step's row opens it.
 */
export default async function OnboardingSettingsPage() {
  const [{ t, terms }, can] = await Promise.all([getWords(), rights()]);
  if (!can.staff) notFound();
  const steps = await getSteps();
  const w = t.people.steps;

  return (
    <SettingsPage title={t.shared.settingsNav.pages.onboarding.label} description={w.lede}>
      {CHECKLISTS.map((list) => (
        <SettingsSection key={list} id={`steps-${list}`} title={terms.checklist[list]} actions={<StepDialog list={list} />}>
          <Steps list={list} rows={steps[list]} />
        </SettingsSection>
      ))}
      <p className="max-w-prose text-sm text-secondary">{w.changeNote}</p>
    </SettingsPage>
  );
}

async function Steps({ list, rows }: { list: ChecklistKind; rows: ChecklistStep[] }) {
  const { t, terms } = await getWords();
  const w = t.people.steps;
  if (!rows.length) {
    return (
      <Card>
        <CardBody>
          <EmptyState size="sm" icon={<ListChecks aria-hidden />} title={w.empty} description={w.emptyText} />
        </CardBody>
      </Card>
    );
  }
  return (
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
            <tr key={s.id} className="row-link-host">
              <th scope="row" className="font-semibold">
                <StepDialog list={list} step={s} />
              </th>
              <td data-label={w.who} className="whitespace-nowrap">{terms.checklistWho[s.who]}</td>
              <td className="w-px whitespace-nowrap text-end">
                <span className="inline-flex items-start gap-1">
                  <MoveButtons step={s} first={i === 0} last={i === rows.length - 1} />
                  <RemoveStepButton step={s} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
