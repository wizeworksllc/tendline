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

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.payroll.title };
}

/** PAY-01, PAY-02: every pay period, the one to export next, and a way to open the next one. */
export default async function PayrollPage() {
  const [p, can] = await Promise.all([getPayroll(), rights()]);
  const { lang, t } = await getWords();
  const w = t.office.payroll;
  const ready = p.periods.filter((x) => x.status === "open" && hasEnded(x, p.today)).length;
  const hasOpen = p.periods.some((x) => x.status === "open");
  const description = ready
    ? w.readyText
    : w.text;

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/billing">{t.office.billing.title}</Link></li>
        <li><span aria-current="page">{w.title}</span></li>
      </Breadcrumb>
      <PageHeader
        title={w.title}
        description={description}
        actions={can.payroll && p.periods.length > 0 && <NewPeriodDialog startsOn={p.next.startsOn} endsOn={p.next.endsOn} primary={!hasOpen} />}
      />

      {p.periods.length ? (
        <Card className="@container">
          {/* Below 56rem the staff count and miles are left out so the open link stays in view; the period page has both. */}
          <Table size="sm" stack="xl">
            <caption className="sr-only">{w.caption}</caption>
            <thead>
              <tr>
                <th scope="col">{w.period}</th>
                <th scope="col" className="hidden text-end @4xl:table-cell">{w.staff}</th>
                <th scope="col" className="text-end">{w.visits}</th>
                <th scope="col" className="text-end">{w.hours}</th>
                <th scope="col" className="hidden text-end @4xl:table-cell">{w.miles}</th>
                <th scope="col" className="text-end">{w.mileage}</th>
                <th scope="col">{t.office.billing.status}</th>
                <th scope="col"><span className="sr-only">{t.office.billing.actions}</span></th>
              </tr>
            </thead>
            <tbody>
              {p.periods.map((x) => {
                const s = periodState(x, p.today, lang);
                const toExport = x.status === "open" && hasEnded(x, p.today);
                return (
                  <tr key={x.id} className="row-link-host">
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        <Link href={`/billing/payroll/${x.id}`} className="link link-hover font-semibold @lg:whitespace-nowrap row-link">{periodLabel(x, lang)}</Link>
                        {x.exportedBy && <span className="text-sm text-secondary">{w.by(x.exportedBy.name)}</span>}
                      </span>
                    </th>
                    <td data-label={w.staff} className="hidden text-end tabular-nums @4xl:table-cell">{x.staff}</td>
                    <td data-label={w.visits} className="text-end tabular-nums">{x.visits}</td>
                    <td data-label={w.hours} className="text-end tabular-nums">{hoursText(x.hours)}</td>
                    <td data-label={w.miles} className="hidden text-end tabular-nums @4xl:table-cell">{milesText(x.miles)}</td>
                    <td data-label={w.mileage} className="text-end tabular-nums">{x.unratedMiles > 0 ? <StateLabel text={t.office.period.noRate} tone="warning" size="sm" /> : dollars(x.mileageCents)}</td>
                    <td data-label={t.office.billing.status}><StateLabel {...s} /></td>
                    {/* D-64: the row opens the period; only a period to export keeps its action, on top of the row. */}
                    <td className="text-end">
                      {toExport && can.payroll && (
                        <Link href={`/billing/payroll/${x.id}`} className="link link-primary row-link-over text-sm font-semibold whitespace-nowrap">
                          {w.reviewExport}
                        </Link>
                      )}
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
              title={w.emptyTitle}
              description={w.emptyText}
              actions={can.payroll && <NewPeriodDialog startsOn={p.next.startsOn} endsOn={p.next.endsOn} primary />}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
