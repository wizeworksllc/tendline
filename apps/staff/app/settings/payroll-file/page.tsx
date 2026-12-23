import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { PayrollFilePage } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import { IdCard } from "@tendline/ui/icons";
import { Definitions } from "@/components/definitions";
import { SettingsSection, Used } from "@/components/settings/section";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { getPayrollFile } from "./data";
import { EditPayrollFileDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["payroll-file"].label };
}

/**
 * The columns of each layout and what they hold. The names are the file's own
 * header row (apps/api/src/payroll.ts), which the payroll system reads, so
 * they stay as the file has them in every language.
 */
function columns(page: PayrollFilePage, w: StaffWords["settings"]["payrollFile"]["holdsText"]): [string, string][] {
  const person: [string, string][] = [
    ["Employee ID", w.employeeId],
    ["Employee", w.employee],
    ["Employee email", w.email],
  ];
  if (page.layout === "detail") {
    return [
      ["Period start, Period end", w.period],
      ...person,
      ["Date", w.date],
      ["Pay code", w.payCode],
      ["Visits", w.visits],
      ["Hours", w.hours],
      ["Miles, Mileage amount", w.miles],
      ["Expenses amount", w.expenses],
      ["Late correction", w.late],
    ];
  }
  return [
    ...person,
    ["Earning code", w.earningCode(page.mileageCode, page.expenseCode)],
    ["Hours", w.earningHours],
    ["Miles", w.earningMiles(page.mileageCode)],
    ["Amount", w.amount(page.mileageCode, page.expenseCode)],
    ["Period start, Period end", w.period],
  ];
}

/**
 * PAY-01 (Q-09): how the pay period file is laid out for the payroll system,
 * the earning codes for mileage and expenses, and who still needs a payroll ID.
 */
export default async function PayrollFileSettingsPage() {
  const [page, { t, terms }] = await Promise.all([getPayrollFile(), getWords()]);
  const w = t.settings.payrollFile;

  return (
    <SettingsPage title={t.shared.settingsNav.pages["payroll-file"].label} description={w.lede}>
      <SettingsSection id="layout" title={w.setup} actions={<EditPayrollFileDialog page={page} />}>
        <Definitions
          rows={[
            [w.layout, terms.payrollLayout[page.layout]],
            [w.mileageCode, <Used key="m" value={<code>{page.mileageCode}</code>} where={w.mileageCodeText} />],
            [w.expenseCode, <Used key="e" value={<code>{page.expenseCode}</code>} where={w.expenseCodeText} />],
          ]}
        />
      </SettingsSection>

      <SettingsSection id="columns" title={w.columns} lede={terms.payrollLayoutNote[page.layout]}>
        <Card>
          <Table size="sm" wrapperClassName="@container">
            <thead>
              <tr>
                <th scope="col">{w.column}</th>
                <th scope="col" className="hidden @2xl:table-cell">{w.holds}</th>
              </tr>
            </thead>
            <tbody>
              {columns(page, w.holdsText).map(([name, text]) => (
                <tr key={name}>
                  <th scope="row" className="@2xl:whitespace-nowrap">
                    <span lang="en">{name}</span>
                    <span className="block font-normal text-secondary @2xl:hidden">{text}</span>
                  </th>
                  <td className="hidden text-secondary @2xl:table-cell">{text}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
        <p className="text-secondary">{w.csv}</p>
      </SettingsSection>

      <SettingsSection id="missing" title={w.missing}>
        {page.missing.length ? (
          <Card>
            <CardBody className="gap-3">
              <p className="text-secondary">{w.missingText}</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {page.missing.map((p) => (
                  <li key={p.id}>
                    <Link href={`/staff/${p.id}`} className="link link-primary">{p.name}</Link>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<IdCard aria-hidden />} title={w.allHave} />
            </CardBody>
          </Card>
        )}
      </SettingsSection>
    </SettingsPage>
  );
}
