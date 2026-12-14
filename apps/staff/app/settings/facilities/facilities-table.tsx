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
      <Table hover size="sm" stack="xl">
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
              // D-64: the whole row opens the facility; the open one is marked by the row, not the link.
              <tr key={f.id} aria-current={open ? "true" : undefined} className={`row-link-host ${f.active ? "" : "text-secondary"}`}>
                <th scope="row" className="font-normal @max-2xl:w-full">
                  <Link href={`/settings/facilities/${f.id}`} className="row-link font-semibold">
                    {f.name}
                  </Link>
                  {/* The kind only: who it is billed as shows in its details below, so a row stays two lines. */}
                  <span className="block text-sm text-secondary">{terms.facilityType[f.type]}</span>
                  {/* Narrow: the address and check-in state under the name. */}
                  <span className="mt-1 flex flex-col gap-1 @2xl:hidden">
                    <span>{f.addressLine}, {f.city} {f.zip}</span>
                    <span className="@xl:hidden"><CheckInState facility={f} radius={radius} /></span>
                  </span>
                </th>
                <td className="hidden @2xl:table-cell">
                  <span className="block whitespace-nowrap">{f.addressLine}</span>
                  <span className="block whitespace-nowrap text-sm text-secondary">{f.city} {f.zip}</span>
                </td>
                <td className="hidden whitespace-nowrap @3xl:table-cell tabular-nums">{f.clients ? w.clientsN(f.clients) : <span className="text-secondary">{t.common.none}</span>}</td>
                <td className="hidden whitespace-nowrap @xl:table-cell"><CheckInState facility={f} radius={radius} /></td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
