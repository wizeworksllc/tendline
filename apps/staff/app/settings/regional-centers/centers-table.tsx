"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { RegionalCenterSummary } from "@tendline/contracts";
import { WorksheetStatus } from "./worksheet-status";

/** Every center of the agency. Its details show below the table. A narrow screen stacks each center into a block. */
export function CentersTable({ centers }: { centers: RegionalCenterSummary[] }) {
  const selected = useSelectedLayoutSegment();
  return (
    <Card>
      <Table hover stack="lg">
        <thead>
          <tr>
            <th scope="col">Regional Center</th>
            <th scope="col" className="hidden @2xl:table-cell">Counties served</th>
            <th scope="col" className="hidden text-right @2xl:table-cell">Services</th>
            <th scope="col" className="hidden text-right @2xl:table-cell">Active clients</th>
            <th scope="col">Worksheet</th>
          </tr>
        </thead>
        <tbody>
          {centers.map((c) => {
            const open = c.id === selected;
            return (
              <tr key={c.id}>
                <th scope="row">
                  <Link
                    href={`/settings/regional-centers/${c.id}`}
                    aria-current={open ? "true" : undefined}
                    className={open ? "link link-primary" : "link link-hover"}
                  >
                    {c.name}
                  </Link>
                  <div className="font-mono font-normal text-secondary">
                    {c.shortName}
                    {!c.active && <span className="font-sans"> (inactive)</span>}
                  </div>
                </th>
                <td className="hidden text-secondary @2xl:table-cell">{c.counties.join(", ") || "Not set"}</td>
                <td className="hidden text-right tabular-nums @2xl:table-cell">{c.serviceCount}</td>
                <td className="hidden text-right tabular-nums @2xl:table-cell">{c.activeClients}</td>
                <td><WorksheetStatus checked={c.layoutCheckedOn !== null} /></td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
