import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, Collapse, CollapseContent, CollapseTitle, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { buttonClasses } from "@wizeworks/silicaui-react/server";
import { USAGE_COUNTS as COUNTS, type PlatformHealth, type UsagePage, type UsageRow } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import { ChartColumn, Download } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { currentOperator, getJson } from "@/lib/api";
import { STACK_PAIR } from "@/lib/stack";
import { bytes, monthName, num, readerToday } from "@/lib/format";
import { Health } from "./health";
import { MonthSelect } from "./month-select";

export const metadata: Metadata = { title: "Usage" };

const MONTH = /^\d{4}-\d{2}$/;
const w = consoleWords.usage;

/** A past month with no recorded size shows a dash that reads "Not recorded". */
function Files({ n }: { n: number | null }) {
  if (n !== null) return <>{bytes(n)}</>;
  return (
    <>
      <span aria-hidden>–</span>
      <span className="sr-only">{w.notRecorded}</span>
    </>
  );
}

/** One row's cells after the name, in the columns' order. */
function Counts({ x, cols }: { x: Omit<UsageRow, "tenant">; cols: ReturnType<typeof w.columns> }) {
  return COUNTS.map((k) => (
    <td key={k} data-label={cols[k]} className={`text-end tabular-nums ${STACK_PAIR}`}>
      {k === "fileBytes" ? <Files n={x.fileBytes} /> : num(x[k])}
    </td>
  ));
}

function Explained() {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm @lg:grid-cols-[9rem_minmax(0,1fr)]">
      {COUNTS.map((k) => (
        <div key={k} className="contents">
          <dt className="font-semibold">{w.names[k]}</dt>
          <dd className="max-w-prose text-secondary">{w.explain[k]}</dd>
        </div>
      ))}
    </dl>
  );
}

/** TEN-11: what each agency used in a month, for invoicing and for the hosting bill. Counts only. */
export default async function UsagePageView({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month } = await searchParams;
  const [page, health, today, operator] = await Promise.all([
    getJson<UsagePage>(`/platform/usage${month && MONTH.test(month) ? `?month=${month}` : ""}`),
    getJson<PlatformHealth>("/platform/health"),
    readerToday(),
    currentOperator(),
  ]);
  if (!page || !health) throw new Error("GET /platform/usage or /platform/health returned nothing");
  const months = page.months.map((m) => ({ value: m, label: monthName(m) }));
  const cols = w.columns(page.filesToday);
  // TEN-06: the download is a platform admin's; the API refuses anyone else and logs each one.
  const canDownload = !!operator?.roles.includes("platform_admin") && page.items.length > 0;

  return (
    <div className="@container flex flex-col gap-page">
      <PageHeader
        title="Usage"
        description="What each agency used in the month. Use it for invoices and to see what grows the hosting bill."
        actions={
          // On a phone the month takes a row and the download the next, full width.
          <div className="flex flex-wrap items-center gap-2 max-sm:flex-col max-sm:items-stretch">
            <MonthSelect month={page.month} months={months} />
            {canDownload && (
              <a href={`/usage/export?month=${page.month}`} className={`${buttonClasses({})} max-sm:min-h-11`} download>
                <Download aria-hidden className="size-4" />
                {w.download}
              </a>
            )}
          </div>
        }
      />

      {page.items.length ? (
        <Card className="@container overflow-hidden">
          <Table size="sm" stack="xl">
            <caption className="sr-only">Usage for {monthName(page.month)}</caption>
            <thead>
              <tr>
                <th scope="col">{cols.tenant}</th>
                {COUNTS.map((k) => (
                  <th key={k} scope="col" className="text-end">{cols[k]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {page.items.map((x) => (
                <tr key={x.tenant.id} className="row-link-host">
                  <th scope="row" className="font-normal">
                    <Link href={`/tenants/${x.tenant.slug}`} className="link link-hover font-semibold row-link">{x.tenant.name}</Link>
                  </th>
                  <Counts x={x} cols={cols} />
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <th scope="row" className="basis-full">{w.total}</th>
                <Counts x={page.totals} cols={cols} />
              </tr>
            </tfoot>
          </Table>
        </Card>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<ChartColumn aria-hidden />} title="No tenants yet" description="Each agency's month shows here once it exists: people signed in, visits, submitted notes, files, route lookups and texts." />
          </CardBody>
        </Card>
      )}

      {/* Two across from a tablet's width; on a laptop the Health box becomes a side column. */}
      <div className="grid grid-cols-1 items-start gap-page @3xl:grid-cols-2 @5xl:grid-cols-[minmax(0,1fr)_22rem]">
        {/* From 640 px the definitions are open in a card; on a phone they fold behind their title, below the table. */}
        <Card className="@container max-sm:hidden">
          <CardBody className="gap-3">
            <Heading level={2} size={5}>{w.about}</Heading>
            <Explained />
          </CardBody>
        </Card>
        <Card className="@container sm:hidden">
          <Collapse ghost>
            <CollapseTitle className="min-h-11 font-semibold">{w.about}</CollapseTitle>
            <CollapseContent>
              <Explained />
            </CollapseContent>
          </Collapse>
        </Card>
        <Health health={health} today={today} />
      </div>
    </div>
  );
}
