"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { RegionalCenterSummary } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { WorksheetStatus } from "./worksheet-status";

/**
 * Every center of the agency. Its details show below the table. A narrow screen stacks each center into a block.
 * A row is two lines at most: the name and its code; the counties keep one line, all of them in the tooltip.
 */
export function CentersTable({ centers }: { centers: RegionalCenterSummary[] }) {
  const selected = useSelectedLayoutSegment();
  const { t } = useWords();
  const w = t.settings.centers;
  return (
    <Card>
      {/* Headers keep one line, and the Worksheet badge gets its room: the counties give way first. */}
      <Table size="sm" stack="lg">
        <thead>
          <tr>
            <th scope="col">{w.center}</th>
            <th scope="col" className="hidden @2xl:table-cell" title={w.counties}>{w.countiesCol}</th>
            <th scope="col" className="hidden text-right @2xl:table-cell">{w.services}</th>
            <th scope="col" className="hidden text-right @2xl:table-cell">{w.clientsCol}</th>
            <th scope="col">{w.worksheet}</th>
          </tr>
        </thead>
        <tbody>
          {centers.map((c) => {
            const open = c.id === selected;
            return (
              // D-64: the whole row opens the center; the open one is marked by the row, not the link.
              <tr key={c.id} aria-current={open ? "true" : undefined} className="row-link-host">
                <th scope="row" className="@2xl:whitespace-nowrap">
                  <Link href={`/settings/regional-centers/${c.id}`} className="row-link font-semibold">
                    {c.name}
                  </Link>
                  <div className="font-mono text-sm font-normal text-secondary">
                    {c.shortName}
                    {!c.active && <span className="font-sans">{w.inactive}</span>}
                  </div>
                </th>
                <td className="hidden max-w-44 truncate text-secondary @2xl:table-cell" title={c.counties.join(", ") || undefined}>
                  {c.counties.join(", ") || t.settings.notSet}
                </td>
                <td className="hidden text-right tabular-nums @2xl:table-cell">{c.serviceCount}</td>
                <td className="hidden text-right tabular-nums @2xl:table-cell">{c.activeClients}</td>
                <td className="whitespace-nowrap"><WorksheetStatus checked={c.layoutCheckedOn !== null} /></td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
