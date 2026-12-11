"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { Facility } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { words } from "@/lib/words";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Where a facility's check-ins stand: the distance, or why the location can't be checked. */
export function CheckInState({ facility, radius }: { facility: Facility; radius: number }) {
  if (!facility.active) return <StateLabel text="Inactive" tone="muted" />;
  return facility.mapped ? <StateLabel text={`Within ${facility.radiusMeters ?? radius} m`} tone="ok" /> : <StateLabel text="Address not found" tone="warning" />;
}

/** VISIT-10: every facility. The open one's details and sessions show below the table (D-25). */
export function FacilitiesTable({ items, radius }: { items: Facility[]; radius: number }) {
  const selected = useSelectedLayoutSegment();
  return (
    <Card>
      <Table hover wrapperClassName="@container">
        <thead>
          <tr>
            <th scope="col">Facility</th>
            <th scope="col" className="hidden @2xl:table-cell">Address</th>
            <th scope="col" className="hidden @3xl:table-cell">Clients</th>
            <th scope="col" className="hidden @xl:table-cell">Check-in</th>
          </tr>
        </thead>
        <tbody>
          {items.map((f) => {
            const open = f.id === selected;
            return (
              <tr key={f.id} className={open ? "bg-primary/5" : f.active ? undefined : "text-secondary"}>
                <th scope="row" className="font-normal @max-2xl:w-full">
                  <Link
                    href={`/settings/facilities/${f.id}`}
                    aria-current={open ? "true" : undefined}
                    className={`font-semibold ${open ? "link link-primary" : "link link-hover"}`}
                  >
                    {f.name}
                  </Link>
                  <span className="block text-secondary">
                    {words.facilityType[f.type]}
                    {f.customer ? ` · billed as ${f.customer.name}` : ""}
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
                <td className="hidden @3xl:table-cell tabular-nums">{f.clients ? plural(f.clients, "client", "clients") : <span className="text-secondary">None</span>}</td>
                <td className="hidden @xl:table-cell"><CheckInState facility={f} radius={radius} /></td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
