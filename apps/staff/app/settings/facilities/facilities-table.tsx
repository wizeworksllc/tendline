"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { Facility } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { useWords } from "@/components/lang";

/** Where a facility's check-ins stand: the distance, or why the location can't be checked. */
export function CheckInState({ facility, radius }: { facility: Facility; radius: number }) {
  const { t } = useWords();
  const w = t.settings.facilities;
  if (!facility.active) return <StateLabel text={w.inactive} tone="muted" />;
  return facility.mapped ? <StateLabel text={w.within(facility.radiusMeters ?? radius)} tone="ok" /> : <StateLabel text={w.notFound} tone="warning" />;
}

/** VISIT-10: every facility. The open one's details and sessions show below the table (D-25). */
export function FacilitiesTable({ items, radius }: { items: Facility[]; radius: number }) {
  const selected = useSelectedLayoutSegment();
  const { t, terms } = useWords();
  const w = t.settings.facilities;
  return (
    <Card>
      <Table hover stack="xl">
        <thead>
          <tr>
            <th scope="col">{w.facility}</th>
            <th scope="col" className="hidden @2xl:table-cell">{w.address}</th>
            <th scope="col" className="hidden @3xl:table-cell">{w.clients}</th>
            <th scope="col" className="hidden @xl:table-cell">{w.checkIn}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((f) => {
            const open = f.id === selected;
            return (
              <tr key={f.id} className={`row-link-host ${open ? "bg-primary/5" : f.active ? "" : "text-secondary"}`}>
                <th scope="row" className="font-normal @max-2xl:w-full">
                  <Link
                    href={`/settings/facilities/${f.id}`}
                    aria-current={open ? "true" : undefined}
                    className={`row-link font-semibold ${open ? "link link-primary" : "link link-hover"}`}
                  >
                    {f.name}
                  </Link>
                  <span className="block text-secondary">
                    {terms.facilityType[f.type]}
                    {f.customer ? w.billedAs(f.customer.name) : ""}
                  </span>
                  {/* Narrow: the address and check-in state under the name. */}
                  <span className="mt-1 flex flex-col gap-1 @2xl:hidden">
                    <span>{f.addressLine}, {f.city} {f.zip}</span>
                    <span className="@xl:hidden"><CheckInState facility={f} radius={radius} /></span>
                  </span>
                </th>
                <td className="hidden @2xl:table-cell">
                  {f.addressLine}
                  <span className="block text-secondary">{f.city} {f.zip}</span>
                </td>
                <td className="hidden @3xl:table-cell tabular-nums">{f.clients ? w.clientsN(f.clients) : <span className="text-secondary">{t.common.none}</span>}</td>
                <td className="hidden @xl:table-cell"><CheckInState facility={f} radius={radius} /></td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
