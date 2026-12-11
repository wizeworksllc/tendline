import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { PayrollFilePage } from "@tendline/contracts";
import { IdCard } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { words } from "@/lib/words";
import { getPayrollFile } from "./data";
import { EditPayrollFileDialog } from "./dialogs";

export const metadata: Metadata = { title: "Payroll file" };

/** The columns of each layout and what they hold. */
function columns(page: PayrollFilePage): [string, string][] {
  const person: [string, string][] = [
    ["Employee ID", "The person's payroll ID, set on their staff record"],
    ["Employee", "Their name"],
    ["Employee email", "Their work email"],
  ];
  if (page.layout === "detail") {
    return [
      ["Period start, Period end", "The pay period"],
      ...person,
      ["Date", "The day worked"],
      ["Pay code", "The service code, or FACILITY- and the service for a facility session"],
      ["Visits", "Visits or sessions on the line"],
      ["Hours", "Checked hours, to 2 decimal places"],
      ["Miles, Mileage amount", "Miles paid and their amount in dollars"],
      ["Expenses amount", "Approved expenses in dollars"],
      ["Late correction", "Yes for work approved after its own period was exported"],
    ];
  }
  return [
    ...person,
    ["Earning code", `A pay code for hours, ${page.mileageCode} for mileage or ${page.expenseCode} for expenses`],
    ["Hours", "Hours on a pay code row"],
    ["Miles", `Miles on the ${page.mileageCode} row`],
    ["Amount", `Dollars on the ${page.mileageCode} and ${page.expenseCode} rows`],
    ["Period start, Period end", "The pay period"],
  ];
}

/** One rule: what it is on the left, its value on the right. */
function Rule({ name, text, value }: { name: string; text: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-4">
      <span className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
        <span className="font-semibold">{name}</span>
        <span className="text-secondary">{text}</span>
      </span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}

/**
 * PAY-01 (Q-09): how the pay period file is laid out for the payroll system,
 * the earning codes for mileage and expenses, and who still needs a payroll ID.
 */
export default async function PayrollFileSettingsPage() {
  const page = await getPayrollFile();

  return (
    <SettingsPage title="Payroll file" description="How the file from each pay period is laid out, so your payroll system can import it.">
      <section aria-labelledby="layout" className="flex flex-col gap-3">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <Heading level={2} size={4} id="layout">Layout</Heading>
          <EditPayrollFileDialog page={page} />
        </div>
        <Card>
          <CardBody className="divide-y divide-base-300 py-1">
            <Rule name="Layout" text={words.payrollLayoutNote[page.layout]} value={words.payrollLayout[page.layout]} />
            <Rule name="Mileage earning code" text="The code for mileage paid on top of wages." value={<code>{page.mileageCode}</code>} />
            <Rule name="Expenses earning code" text="The code for expenses paid back, such as parking." value={<code>{page.expenseCode}</code>} />
          </CardBody>
        </Card>
      </section>

      <section aria-labelledby="columns" className="flex flex-col gap-3">
        <Heading level={2} size={4} id="columns">Columns in the file</Heading>
        <Card>
          <Table wrapperClassName="@container">
            <thead>
              <tr>
                <th scope="col">Column</th>
                <th scope="col" className="hidden @2xl:table-cell">What it holds</th>
              </tr>
            </thead>
            <tbody>
              {columns(page).map(([name, text]) => (
                <tr key={name}>
                  <th scope="row" className="@2xl:whitespace-nowrap">
                    {name}
                    <span className="block font-normal text-secondary @2xl:hidden">{text}</span>
                  </th>
                  <td className="hidden text-secondary @2xl:table-cell">{text}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
        <p className="text-secondary">The file is a CSV in UTF-8, one header row, then the rows. Excel and most payroll systems can open it.</p>
      </section>

      <section aria-labelledby="missing" className="flex flex-col gap-3">
        <Heading level={2} size={4} id="missing">People without a payroll ID</Heading>
        {page.missing.length ? (
          <Card>
            <CardBody className="gap-3">
              <p className="text-secondary">Their rows have a blank Employee ID, so the payroll system may not match them. Add the ID on each person&apos;s staff record, under Role and team.</p>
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
              <EmptyState size="sm" icon={<IdCard aria-hidden />} title="Everyone who delivers visits has a payroll ID" />
            </CardBody>
          </Card>
        )}
      </section>
    </SettingsPage>
  );
}
