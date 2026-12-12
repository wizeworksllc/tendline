import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { PlatformHealth, UsagePage } from "@tendline/contracts";
import { ChartColumn } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { getJson } from "@/lib/api";
import { STACK_PAIR } from "@/lib/stack";
import { bytes, monthName, num, readerToday } from "@/lib/format";
import { Health } from "./health";
import { MonthSelect } from "./month-select";

export const metadata: Metadata = { title: "Usage" };

const MONTH = /^\d{4}-\d{2}$/;

/** TEN-11: what each agency used in a month, for invoicing and for the hosting bill. Counts only. */
export default async function UsagePageView({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month } = await searchParams;
  const [page, health, today] = await Promise.all([
    getJson<UsagePage>(`/platform/usage${month && MONTH.test(month) ? `?month=${month}` : ""}`),
    getJson<PlatformHealth>("/platform/health"),
    readerToday(),
  ]);
  if (!page || !health) throw new Error("GET /platform/usage or /platform/health returned nothing");
  const months = page.months.map((m) => ({ value: m, label: monthName(m) }));

  return (
    <div className="@container flex flex-col gap-6">
      <PageHeader
        title="Usage"
        description="What each agency used in the month. Use it for invoices and to see what grows the hosting bill."
        actions={<MonthSelect month={page.month} months={months} />}
      />

      {page.items.length ? (
        <Card className="@container overflow-hidden">
          <Table stack="lg" hover>
            <caption className="sr-only">Usage for {monthName(page.month)}</caption>
            <thead>
              <tr>
                <th scope="col">Tenant</th>
                <th scope="col" className="text-end">Active staff</th>
                <th scope="col" className="text-end">Visits</th>
                <th scope="col" className="text-end">Notes signed</th>
                <th scope="col" className="text-end">Files stored</th>
                <th scope="col" className="text-end">Route lookups</th>
                <th scope="col" className="text-end">Texts sent</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map((x) => (
                <tr key={x.tenant.id} className="relative">
                  <th scope="row" className="font-normal">
                    <Link href={`/tenants/${x.tenant.slug}`} className="link link-hover font-semibold after:absolute after:inset-0">{x.tenant.name}</Link>
                  </th>
                  <td data-label="Active staff" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{num(x.activeStaff)}</span></td>
                  <td data-label="Visits" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{num(x.visits)}</span></td>
                  <td data-label="Notes signed" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{num(x.notesSigned)}</span></td>
                  <td data-label="Files stored" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{bytes(x.fileBytes)}</span></td>
                  <td data-label="Route lookups" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{num(x.routeLookups)}</span></td>
                  <td data-label="Texts sent" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{num(x.textsSent)}</span></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <th scope="row" className="basis-full">All tenants</th>
                <td data-label="Active staff" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{num(page.totals.activeStaff)}</span></td>
                <td data-label="Visits" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{num(page.totals.visits)}</span></td>
                <td data-label="Notes signed" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{num(page.totals.notesSigned)}</span></td>
                <td data-label="Files stored" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{bytes(page.totals.fileBytes)}</span></td>
                <td data-label="Route lookups" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{num(page.totals.routeLookups)}</span></td>
                <td data-label="Texts sent" className={`text-end tabular-nums ${STACK_PAIR}`}><span className="font-mono">{num(page.totals.textsSent)}</span></td>
              </tr>
            </tfoot>
          </Table>
        </Card>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<ChartColumn aria-hidden />} title="No tenants yet" description="Each agency's month shows here once it exists: people signed in, visits, signed notes, files, route lookups and texts." />
          </CardBody>
        </Card>
      )}

      {/* Two across from a tablet's width; on a laptop the Health box becomes a side column. */}
      <div className="grid grid-cols-1 items-start gap-6 @3xl:grid-cols-2 @5xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Card className="@container">
        <CardBody className="gap-3">
          <Heading level={2} size={5}>What each column counts</Heading>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm @lg:grid-cols-[9rem_minmax(0,1fr)]">
            <dt className="font-semibold">Active staff</dt>
            <dd className="max-w-prose text-secondary">People who signed in to the agency's apps at least once in the month.</dd>
            <dt className="font-semibold">Visits</dt>
            <dd className="max-w-prose text-secondary">Visits dated in the month, done or still booked. Cancelled visits are left out.</dd>
            <dt className="font-semibold">Notes signed</dt>
            <dd className="max-w-prose text-secondary">Visit notes signed in the month.</dd>
            <dt className="font-semibold">Files stored</dt>
            <dd className="max-w-prose text-secondary">Everything the agency keeps today: photos, documents and signed PDFs. Storage cost grows with it.</dd>
            <dt className="font-semibold">Route lookups</dt>
            <dd className="max-w-prose text-secondary">Road-distance lookups for mileage, one per trip. Routing runs on our own server (D-16), so there is no fee for each lookup; many lookups only add load to that server.</dd>
            <dt className="font-semibold">Texts sent</dt>
            <dd className="max-w-prose text-secondary">Text messages sent for the agency, such as portal sign-in codes. Each text costs money, so this cost grows with use.</dd>
          </dl>
        </CardBody>
      </Card>
      <Health health={health} today={today} />
      </div>
    </div>
  );
}
