"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { RegionalCenterSummary } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { WorksheetStatus } from "./worksheet-status";

/** Every center of the agency. Its details show below the table. A narrow screen stacks each center into a block. */
export function CentersTable({ centers }: { centers: RegionalCenterSummary[] }) {
  const selected = useSelectedLayoutSegment();
  const { t } = useWords();
  const w = t.settings.centers;
  return (
    <Card>
      <Table hover stack="lg">
        <thead>
          <tr>
            <th scope="col">{w.center}</th>
            <th scope="col" className="hidden @2xl:table-cell">{w.counties}</th>
            <th scope="col" className="hidden text-right @2xl:table-cell">{w.services}</th>
            <th scope="col" className="hidden text-right @2xl:table-cell">{w.activeClients}</th>
            <th scope="col">{w.worksheet}</th>
          </tr>
        </thead>
        <tbody>
          {centers.map((c) => {
            const open = c.id === selected;
            return (
              <tr key={c.id} className="row-link-host">
                <th scope="row">
                  <Link
                    href={`/settings/regional-centers/${c.id}`}
                    aria-current={open ? "true" : undefined}
                    className={`row-link ${open ? "link link-primary" : "link link-hover"}`}
                  >
                    {c.name}
                  </Link>
                  <div className="font-mono font-normal text-secondary">
                    {c.shortName}
                    {!c.active && <span className="font-sans">{w.inactive}</span>}
                  </div>
                </th>
                <td className="hidden text-secondary @2xl:table-cell">{c.counties.join(", ") || t.settings.notSet}</td>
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
