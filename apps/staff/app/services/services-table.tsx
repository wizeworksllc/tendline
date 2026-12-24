import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { VendorServiceRow } from "@tendline/contracts";
import { RowMatch } from "@/components/row-search";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { shortOf } from "../regional-centers/centers";
import { serviceHref, serviceText } from "./services";

/** One row a service: what it is, who pays, its codes and today's rate. A narrow table keeps the name, the codes and the rate. */
export async function ServicesTable({ items, canEdit }: { items: VendorServiceRow[]; canEdit: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.office.centers;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{t.office.services.title}</caption>
        <thead>
          <tr>
            <th scope="col">{w.service}</th>
            <th scope="col" className="hidden @2xl:table-cell">{w.center}</th>
            <th scope="col" className="hidden @2xl:table-cell">{w.code}</th>
            <th scope="col" className="hidden @3xl:table-cell">{w.vendorNumber}</th>
            <th scope="col" className="hidden @xl:table-cell">{w.rate}</th>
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
              <RowMatch key={s.id} text={serviceText(s)}>
                <tr className="row-link-host">
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Link href={serviceHref(s, canEdit)} className="link link-hover font-semibold row-link">{s.name}</Link>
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
                </tr>
              </RowMatch>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
