import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { VendorServiceRow } from "@tendline/contracts";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import { SortHead } from "@/components/list-parts";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { shortOf } from "../regional-centers/centers";
import { SERVICE_SORT_START, serviceColumns, type ServiceSort } from "./filters";
import { serviceHref } from "./services";

/** One row a service: what it is, who pays, its codes and today's rate. A narrow table keeps the name, the codes and the rate. */
export async function ServicesTable({ items }: { items: VendorServiceRow[] }) {
  const { t, terms, f } = await getWords();
  const w = t.office.centers;
  const columns = serviceColumns(t);
  const head = (key: ServiceSort, className?: string) => <SortHead column={columns[key]} start={SERVICE_SORT_START} {...(className ? { className } : {})} />;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{t.office.services.title}</caption>
        <thead>
          <tr>
            {head("name")}
            {head("center", "hidden @2xl:table-cell")}
            {head("code", "hidden @2xl:table-cell")}
            {head("vendor", "hidden @3xl:table-cell")}
            {head("rate", "hidden @xl:table-cell")}
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((s) => {
            const rate = (
              <span className="flex flex-col items-start gap-0.5">
                {s.currentRate ? (
                  <span className="whitespace-nowrap"><span className="tabular-nums">{f.money(s.currentRate.rateCents)}</span> <span className="text-secondary">{terms.unitPer[s.unit]}</span></span>
                ) : (
                  <StateLabel text={w.badge.rate} tone="warning" />
                )}
                {s.nextRate && <span className="text-sm text-secondary">{w.rateFrom(f.money(s.nextRate.rateCents), f.date(s.nextRate.effectiveFrom))}</span>}
              </span>
            );
            return (
              <RowShown key={s.id} id={s.id}>
                <tr className="row-link-host">
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Link href={serviceHref(s)} scroll={false} className="link link-hover font-semibold row-link">{s.name}</Link>
                        {!(s.active && s.center.active) && <StateLabel text={w.ended} tone="muted" />}
                        {s.kind === null && <StateLabel text={w.badge.kind} tone="warning" />}
                      </span>
                      {/* An agency often names a service after its kind: once is enough. */}
                      {s.kind && terms.serviceLong[s.kind] !== s.name && <span className="text-sm text-secondary">{terms.serviceLong[s.kind]}</span>}
                      <span className="text-sm text-secondary @2xl:hidden">{t.office.services.codesLine(shortOf(s.center), s.serviceCode, s.subCode, s.vendorNumber)}</span>
                      <span className="@xl:hidden">{rate}</span>
                    </span>
                  </th>
                  <td className="hidden @2xl:table-cell">{shortOf(s.center)}</td>
                  <td className="hidden @2xl:table-cell">
                    <span className="flex flex-col gap-0.5">
                      <span>{s.serviceCode}</span>
                      {s.subCode && <span className="text-sm whitespace-nowrap text-secondary">{w.subCodeIs(s.subCode)}</span>}
                    </span>
                  </td>
                  <td className="hidden @3xl:table-cell">{s.vendorNumber}</td>
                  <td className="hidden @xl:table-cell">{rate}</td>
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
