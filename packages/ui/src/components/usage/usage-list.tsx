"use client";

import { Card, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { UsageLine, UsageMonth } from "@tendline/contracts";
import { ChevronRight } from "../../icons";
import { usageRows, type UsageApp } from "./usage-strip";
import { staffLine, UsageBadge } from "./usage-facts";

export interface UsageLinks {
  /** One row's address, for the side panel. */
  open: (id: string) => string;
  /** How this app writes a name: the office in full, the consultant app the first name and an initial. */
  name: (client: UsageLine["client"]) => string;
  /** The office shows the UCI under the name; the consultant app never does. */
  uci: boolean;
}

/**
 * VISIT-31 (D-153): Service logs with View set to Usage. One row for each authorization in the month, the short ones on
 * top and tinted. It takes the logs' place; the page's search bar narrows it. A row opens in the side panel.
 */
export function UsageList({ usage, app, links }: { usage: UsageMonth; app: UsageApp; links: UsageLinks }) {
  const { words: w, f, link: LinkAs } = app;
  const at = (key: string) => app.params.get(key) ?? "";
  const shown = usageRows(usage, app.params).filter((r) => (!at("who") || r.who === at("who")) && (!at("result") || r.result === at("result")));
  if (!shown.length) {
    return (
      <Card>
        <EmptyState size="sm" title={usage.rows.length ? w.noMatch : w.none} description={usage.rows.length ? w.noMatchText : w.noneText} />
      </Card>
    );
  }
  const number = (r: UsageLine, step: keyof UsageLine["numbers"], className = "") => (
    <td data-label={w.step[step]} className={`text-end tabular-nums ${className}`}>{f.number(r.numbers[step], 2)}</td>
  );
  return (
      <Card>
        <Table size="sm" stack="lg">
          <thead>
            <tr>
              <th scope="col">{w.individual}</th>
              <th scope="col" className="@max-3xl:hidden">{w.service}</th>
              <th scope="col" className="@max-5xl:hidden">{w.staff}</th>
              <th scope="col" className="text-end">{w.step.authorized}</th>
              <th scope="col" className="text-end">{w.step.scheduled}</th>
              <th scope="col" className="text-end @max-4xl:hidden">{w.step.completed}</th>
              <th scope="col" className="text-end">{w.step.used}</th>
              <th scope="col" className="text-end @max-4xl:hidden">{w.step.approved}</th>
              <th scope="col">{w.result}</th>
              <th className="@max-3xl:hidden"><span className="sr-only">{w.open}</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const name = links.name(r.client);
              return (
                <tr key={r.id} data-result={r.result} className={`row-link-host ${r.result === "short" ? "bg-warning/10 shadow-[inset_3px_0_0_var(--color-warning)]" : ""}`}>
                  <th scope="row" className="font-normal">
                    <div className="flex min-w-0 flex-col">
                      <LinkAs href={links.open(r.id)} scroll={false} className="row-link font-semibold" aria-label={w.row(name, `${r.service.name} ${r.service.code}`)}>{name}</LinkAs>
                      {links.uci && r.client.uci && <span className="text-sm text-secondary">UCI {r.client.uci}</span>}
                      <span className="text-sm text-secondary @3xl:hidden">
                        {r.service.name}, <span className="font-mono">{r.service.code}</span>
                      </span>
                    </div>
                  </th>
                  <td className="@max-3xl:hidden">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-semibold">{r.service.name}</span>
                      <span className="text-sm text-secondary">
                        <span className="font-mono">{r.service.code}</span>, {w.rowUnit[r.service.unit]}
                      </span>
                    </div>
                  </td>
                  <td className="@max-5xl:hidden">
                    <div className="flex min-w-0 flex-col">
                      <span>{staffLine(r, w)}</span>
                      <span className="text-sm text-secondary">{w.role[r.who]}</span>
                    </div>
                  </td>
                  {number(r, "authorized")}
                  {number(r, "scheduled", r.result === "on_track" ? "" : "font-semibold")}
                  {number(r, "completed", "@max-4xl:hidden")}
                  {number(r, "used")}
                  {number(r, "approved", "@max-4xl:hidden")}
                  <td><UsageBadge result={r.result} gap={r.gap} words={w} f={f} /></td>
                  <td className="w-8 @max-3xl:hidden"><ChevronRight aria-hidden className="size-4 text-secondary" /></td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <p className="border-t border-base-300 px-(--card-edge) py-3 text-sm text-secondary">{w.showing(shown.length, usage.rows.length)}</p>
      </Card>
  );
}
