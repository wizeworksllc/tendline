// D-161: the tables of a Regional Center's record: its services, invoices and authorizations. `short`: the first few, on
// Overview, with no sorting.
import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import {
  CENTER_AUTHORIZATION_SORT_START,
  CENTER_INVOICE_SORT_START,
  CENTER_SERVICE_SORT_START,
  type CenterAuthorization,
  type CenterAuthorizationSort,
  type CenterInvoiceSort,
  type CenterMonth,
  type CenterServiceSort,
  type VendorService,
} from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { centerState } from "@/lib/billing";
import { authState, fullName } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { partnerForm } from "@/app/community-partners/partners";
import { centerForm, monthCents } from "./centers";

type Columns<K extends string> = Record<K, SortColumn<K>>;
export function serviceColumns(t: StaffWords): Columns<CenterServiceSort> {
  const w = t.office.centers;
  return { service: { key: "service", label: w.service, holds: "text" }, code: { key: "code", label: w.code, holds: "text" }, rate: { key: "rate", label: w.rate, holds: "number" } };
}
export function invoiceColumns(t: StaffWords): Columns<CenterInvoiceSort> {
  const w = t.office.centers;
  return { month: { key: "month", label: w.month, holds: "date" }, amount: { key: "amount", label: w.amount, holds: "number" }, state: { key: "state", label: w.state, holds: "status" } };
}
export function authorizationColumns(t: StaffWords): Columns<CenterAuthorizationSort> {
  const w = t.office.centers;
  return {
    client: { key: "client", label: w.individual, holds: "text" },
    service: { key: "service", label: w.service, holds: "text" },
    used: { key: "used", label: t.clients.list.unitsUsed, holds: "number" },
    ends: { key: "ends", label: w.ends, holds: "date" },
  };
}

function Head<K extends string>({ column, start, short, className }: { column: SortColumn<K>; start: string; short: boolean; className?: string }) {
  if (short) return <th scope="col" className={className}>{column.label}</th>;
  return <SortHead column={column} start={start} {...(className ? { className } : {})} />;
}

/** PLAT-07: what the center pays for, with its codes and rate. A row opens the service beside the page. A community partner's too (D-179). */
export async function ServicesTable({ items, short = false, ...of }: ({ centerId: string } | { partnerId: string }) & { items: VendorService[]; short?: boolean }) {
  const open = (serviceId: string) => ("partnerId" in of ? partnerForm.service(of.partnerId, serviceId) : centerForm.service(of.centerId, serviceId));
  const { t, terms, f } = await getWords();
  const w = t.office.centers;
  const col = serviceColumns(t);
  const head = { start: CENTER_SERVICE_SORT_START, short };
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.services}</caption>
        <thead>
          <tr>
            <Head column={col.service} {...head} />
            <Head column={col.code} {...head} />
            <Head column={col.rate} {...head} />
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((s) => (
            <RowShown key={s.id} id={s.id}>
              <tr className="row-link-host">
                <th scope="row" className="w-full font-normal">
                  <span className="flex flex-col">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Link href={open(s.id)} scroll={false} className="row-link font-semibold">{s.name}</Link>
                      {!s.active && <StateLabel text={w.ended} tone="muted" size="sm" />}
                      {s.active && s.kind === null && <StateLabel text={w.badge.kind} tone="warning" size="sm" />}
                    </span>
                    {s.vendorNumber && <span className="text-sm text-secondary">{t.office.records.center.vendor(s.vendorNumber)}</span>}
                  </span>
                </th>
                <td data-label={w.code}>
                  <span className="flex flex-col whitespace-nowrap">
                    <span className="font-semibold">{s.serviceCode}</span>
                    {s.subCode && <span className="text-sm text-secondary">{w.subCodeIs(s.subCode)}</span>}
                  </span>
                </td>
                <td data-label={w.rate}>
                  <span className="flex flex-col items-start whitespace-nowrap">
                    {s.currentRate ? <span className="tabular-nums">{f.money(s.currentRate.rateCents)} {terms.unitPer[s.unit]}</span> : <StateLabel text={w.badge.rate} tone="warning" />}
                    {s.nextRate && <span className="text-sm text-secondary">{w.rateFrom(f.money(s.nextRate.rateCents), f.dateShort(s.nextRate.effectiveFrom))}</span>}
                  </span>
                </td>
                <OpenCell />
              </tr>
            </RowShown>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

/** BILL-05, BILL-06: the center's months, this one so far first. A row opens the month's worksheet. */
export async function InvoicesTable({ centerId, thisMonth, items, short = false }: { centerId: string; thisMonth: string; items: CenterMonth[]; short?: boolean }) {
  const { lang, t, f } = await getWords();
  const w = t.office.centers;
  const col = invoiceColumns(t);
  const head = { start: CENTER_INVOICE_SORT_START, short };
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.invoices}</caption>
        <thead>
          <tr>
            <Head column={col.month} {...head} />
            <Head column={col.amount} className="text-end" {...head} />
            <Head column={col.state} {...head} />
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((m) => {
            const state = centerState(m, lang);
            return (
              <RowShown key={m.month} id={m.month}>
                <tr className="row-link-host">
                  <th scope="row" className="w-1/2 font-normal">
                    <Link href={`/billing/${centerId}${m.month === thisMonth ? "" : `?month=${m.month}`}`} className="row-link font-semibold">{f.label(f.month(m.month))}</Link>
                  </th>
                  <td className="text-end tabular-nums">{f.money(monthCents(m))}</td>
                  <td><StateLabel {...state} note={state.note ?? (m.held > 0 && !m.invoice ? w.heldN(m.held) : null)} /></td>
                  <OpenCell />
                </tr>
              </RowShown>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}

/** AUTH-01, AUTH-04: the authorizations of the center's individuals. A row opens that individual's Authorizations tab. */
export async function AuthorizationsTable({ items, today }: { items: CenterAuthorization[]; today: string }) {
  const { lang, t, f } = await getWords();
  const r = t.office.records.center;
  const col = authorizationColumns(t);
  const head = { start: CENTER_AUTHORIZATION_SORT_START, short: false };
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{t.office.records.tab.authorizations}</caption>
        <thead>
          <tr>
            <Head column={col.client} {...head} />
            <Head column={col.service} {...head} />
            <Head column={col.used} className="@xl:@max-4xl:hidden" {...head} />
            <Head column={col.ends} {...head} />
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((a) => {
            const state = authState(a, today, lang);
            return (
              <RowShown key={a.id} id={a.id}>
                <tr className="row-link-host">
                  <th scope="row" className="max-w-64 font-normal @max-xl:max-w-none">
                    <span className="flex min-w-0 items-center gap-3">
                      <PersonAvatar name={fullName(a.client)} photoId={null} size="sm" label={false} className="flex-none" />
                      <span className="flex min-w-0 flex-col">
                        <Link href={`/individuals/${a.client.id}/authorizations`} className="row-link truncate font-semibold">{fullName(a.client)}</Link>
                        {a.client.uci && <span className="truncate text-sm text-secondary">UCI {a.client.uci}</span>}
                      </span>
                    </span>
                  </th>
                  <td className="max-w-64 @max-xl:max-w-none @max-xl:basis-full">
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold" title={a.service.name}>{a.service.name}</span>
                      <span className="truncate text-sm text-secondary">{a.number}</span>
                      {/* A middle width: the units are here, for they have no room of their own. */}
                      <span className="mt-1 hidden @xl:@max-4xl:block"><UnitsBar used={a.unitsUsed} authorized={a.unitsApproved} unit={a.service.unit} period={a.unitsPeriod} short /></span>
                    </span>
                  </td>
                  <td className="@xl:@max-4xl:hidden"><UnitsBar used={a.unitsUsed} authorized={a.unitsApproved} unit={a.service.unit} period={a.unitsPeriod} short /></td>
                  <td>
                    <span className="flex flex-col items-start gap-0.5 @max-xl:flex-row @max-xl:items-center @max-xl:gap-2">
                      <StateLabel tone={a.open ? state.tone : "muted"} text={!a.open ? r.view.ended : a.ending ? r.endsSoon : t.office.records.people.open} />
                      <span className="text-sm whitespace-nowrap text-secondary">{f.date(a.endDate)}</span>
                    </span>
                  </td>
                  <OpenCell />
                </tr>
              </RowShown>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
