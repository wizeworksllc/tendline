import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { Wallet } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { StateLabel } from "@/components/state-label";
import { dollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { hasEnded, hoursText, milesText, periodLabel, periodState } from "@/lib/payroll";
import { rights } from "@/lib/rights";
import { getPayroll } from "./data";
import { NewPeriodDialog } from "./dialogs";

export const metadata: Metadata = { title: "Payroll" };

/** PAY-01, PAY-02: every pay period, the one to export next, and a way to open the next one. */
export default async function PayrollPage() {
  const [p, can] = await Promise.all([getPayroll(), rights()]);
  const { lang } = await getWords();
  const ready = p.periods.filter((x) => x.status === "open" && hasEnded(x, p.today)).length;
  const hasOpen = p.periods.some((x) => x.status === "open");
  const description = ready
    ? "A pay period has ended. Review it, then export it for your payroll system. Exporting locks it."
    : "Approved hours and mileage for each pay period, as a file for your payroll system. Exporting a period locks it.";

  return (
    <div className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/billing">Billing</Link></li>
        <li><span aria-current="page">Payroll</span></li>
      </Breadcrumb>
      <PageHeader
        title="Payroll"
        description={description}
        actions={can.payroll && p.periods.length > 0 && <NewPeriodDialog startsOn={p.next.startsOn} endsOn={p.next.endsOn} primary={!hasOpen} />}
      />

      {p.periods.length ? (
        <Card className="@container">
          <Table stack="xl">
            <caption className="sr-only">Pay periods, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Pay period</th>
                <th scope="col" className="text-end">Staff</th>
                <th scope="col" className="text-end">Visits</th>
                <th scope="col" className="text-end">Hours</th>
                <th scope="col" className="hidden text-end @2xl:table-cell">Miles</th>
                <th scope="col" className="text-end">Mileage</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {p.periods.map((x) => {
                const s = periodState(x, p.today, lang);
                const toExport = x.status === "open" && hasEnded(x, p.today);
                return (
                  <tr key={x.id}>
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        <Link href={`/billing/payroll/${x.id}`} className="link link-hover font-semibold">{periodLabel(x, lang)}</Link>
                        {x.exportedBy && <span className="text-sm text-secondary">By {x.exportedBy.name}</span>}
                      </span>
                    </th>
                    <td data-label="Staff" className="text-end tabular-nums">{x.staff}</td>
                    <td data-label="Visits" className="text-end tabular-nums">{x.visits}</td>
                    <td data-label="Hours" className="text-end tabular-nums">{hoursText(x.hours)}</td>
                    <td data-label="Miles" className="hidden text-end tabular-nums @2xl:table-cell">{milesText(x.miles)}</td>
                    <td data-label="Mileage" className="text-end tabular-nums">{dollars(x.mileageCents)}</td>
                    <td data-label="Status"><StateLabel text={s.text} tone={s.tone} /></td>
                    <td className="text-end">
                      <Link href={`/billing/payroll/${x.id}`} className="link link-primary text-sm font-semibold whitespace-nowrap">
                        {toExport && can.payroll ? "Review and export" : x.status === "exported" ? "Open and download" : "Open"}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Wallet aria-hidden />}
              title="No pay periods yet"
              description="Open the first one. It holds every approved visit up to its last day. Its dates start as the 14 days to yesterday. Change them to match your pay calendar."
              actions={can.payroll && <NewPeriodDialog startsOn={p.next.startsOn} endsOn={p.next.endsOn} primary />}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
