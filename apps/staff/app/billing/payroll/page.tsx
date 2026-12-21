import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { PayrollOverview } from "@tendline/contracts";
import type { Lang, StaffFormat, StaffWords } from "@tendline/i18n";
import { CalendarRange, ChevronRight, Download, Wallet } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { StateLabel } from "@/components/state-label";
import { dollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { hasEnded, hoursText, milesText, periodLabel, periodState } from "@/lib/payroll";
import { rights } from "@/lib/rights";
import { checkItems, PayChecklist, PeriodStats } from "./checklist";
import { getPayroll } from "./data";
import { ExportButton, NewPeriodDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.payroll.title };
}

/** Exported periods shown before "Earlier periods" (D-108: a home page caps its panels). */
const EXPORTED_SHOWN = 3;

type ToExport = NonNullable<PayrollOverview["toExport"]>;

/** D-108: the period to export, on top: its numbers, then Before you export. */
function PeriodToExport({ p, today, canExport, t, f, lang }: { p: ToExport; today: string; canExport: boolean; t: StaffWords; f: StaffFormat; lang: Lang }) {
  const w = t.office.payroll;
  const pw = t.office.period;
  const label = periodLabel(p, lang);
  const items = checkItems(p, t);
  return (
    <section aria-labelledby="to-export" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Heading level={2} size={4} id="to-export">{label}</Heading>
            <StateLabel {...periodState(p, today, lang, items.filter((x) => !x.done).length)} />
          </div>
          <p className="text-sm text-secondary">{w.home.ended(f.date(p.endsOn))}</p>
        </div>
        <div className="flex flex-wrap gap-2.5 max-sm:w-full max-sm:*:flex-1">
          <Link href={`/billing/payroll/${p.id}`} className="btn">{w.home.openPeriod}</Link>
          {canExport && p.staff > 0 && p.unratedMiles === 0 && (
            <ExportButton id={p.id} label={label} people={pw.people(p.staff)} visits={`${pw.visits(p.visits)}${p.sessions ? `, ${pw.sessions(p.sessions)}` : ""}`} hours={pw.hours(hoursText(p.hours))} waiting={p.waiting} />
          )}
        </div>
      </div>
      <PeriodStats p={p} label={label} t={t} />
      <Card>
        <CardBody>
          <PayChecklist items={items} t={t} id="to-export-checks" level={3} />
        </CardBody>
      </Card>
    </section>
  );
}

/** PAY-01, PAY-02 (D-108): the period to export on top, the other open ones, then every exported one with its file. */
export default async function PayrollPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [p, can, raw] = await Promise.all([getPayroll(), rights(), searchParams]);
  const { lang, t, f } = await getWords();
  const w = t.office.payroll;
  const h = w.home;
  const pw = t.office.period;

  if (!p.periods.length) {
    return (
      <div className="flex flex-col gap-6">
        <Breadcrumb>
          <li><Link href="/billing">{t.office.billing.title}</Link></li>
          <li><span aria-current="page">{w.title}</span></li>
        </Breadcrumb>
        <PageHeader title={w.title} description={h.lede} />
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
      </div>
    );
  }

  // Open periods other than the one to export: one that has ended waits its turn; the one holding today fills up.
  const open = p.periods.filter((x) => x.status === "open" && x.id !== p.toExport?.id).reverse();
  const exported = p.periods.filter((x) => x.status === "exported");
  const all = raw.all === "1";
  const shown = all ? exported : exported.slice(0, EXPORTED_SHOWN);

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/billing">{t.office.billing.title}</Link></li>
        <li><span aria-current="page">{w.title}</span></li>
      </Breadcrumb>
      <PageHeader title={w.title} description={h.lede} />

      {p.toExport && <PeriodToExport p={p.toExport} today={p.today} canExport={can.payroll} t={t} f={f} lang={lang} />}

      {open.length > 0 && (
        <Card>
          <ul className="flex flex-col">
            {open.map((x, i) => {
              const ended = hasEnded(x, p.today);
              return (
                <li key={x.id} className={i ? "border-t border-base-200" : undefined}>
                  <Link href={`/billing/payroll/${x.id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-base-200/50 max-sm:px-4">
                    <CalendarRange aria-hidden className="size-5 shrink-0 text-primary" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold">{periodLabel(x, lang)}</span>
                        <StateLabel {...periodState(x, p.today, lang)} />
                      </span>
                      <span className="text-sm text-secondary">
                        {ended ? h.ended(f.date(x.endsOn)) : h.soFar(pw.people(x.staff), pw.visits(x.visits), pw.hours(hoursText(x.hours)))}
                      </span>
                    </span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card className="card-table @container">
        <CardBody className="gap-1 pb-0">
          <Heading level={2} size={5}>{h.exported}</Heading>
          <p className="text-sm text-secondary">{exported.length ? h.exportedText : h.noneExported}</p>
        </CardBody>
        {exported.length > 0 && (
          // Below 56rem the people and miles are left out so the file button stays in view; the period page has both.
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
                <th scope="col">{t.shared.payroll.exported}</th>
                <th scope="col"><span className="sr-only">{pw.download}</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((x) => {
                const label = periodLabel(x, lang);
                return (
                  <tr key={x.id} className="row-link-host">
                    <th scope="row" className="font-normal">
                      <Link href={`/billing/payroll/${x.id}`} className="link link-hover font-semibold @lg:whitespace-nowrap row-link">{label}</Link>
                    </th>
                    <td data-label={w.staff} className="hidden text-end tabular-nums @4xl:table-cell">{x.staff}</td>
                    <td data-label={w.visits} className="text-end tabular-nums">{x.visits}</td>
                    <td data-label={w.hours} className="text-end tabular-nums">{hoursText(x.hours)}</td>
                    <td data-label={w.miles} className="hidden text-end tabular-nums @4xl:table-cell">{milesText(x.miles)}</td>
                    <td data-label={w.mileage} className="text-end tabular-nums">{dollars(x.mileageCents)}</td>
                    <td>
                      <StateLabel text={t.shared.payroll.exported} tone="ok" note={h.exportedBy(f.dateShort(x.exportedOn!), x.exportedBy?.name ?? null)} />
                    </td>
                    <td className="text-end">
                      <a href={`/billing/payroll/${x.id}/file`} download className="btn btn-square btn-sm row-link-over" aria-label={h.download(label)} title={pw.download}>
                        <Download aria-hidden />
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
        {(exported.length > EXPORTED_SHOWN || can.settings) && (
          <CardBody className="flex-row flex-wrap gap-x-5 gap-y-2 pt-3">
            {exported.length > EXPORTED_SHOWN && (
              <Link href={all ? "/billing/payroll" : "/billing/payroll?all=1"} scroll={false} className="link link-primary text-sm font-semibold">
                {all ? h.fewer : h.earlier(exported.length - EXPORTED_SHOWN)}
              </Link>
            )}
            {can.settings && (
              <Link href="/settings/payroll-file" className="link link-primary text-sm font-semibold">{h.fileSettings}</Link>
            )}
          </CardBody>
        )}
      </Card>
    </div>
  );
}
