"use client";

import type { ReactNode } from "react";
import { Card, EmptyState, Table } from "@wizeworks/silicaui-react";
import { listSize, listSort, USAGE_SORTS, type ListSort, type UsageLine, type UsageMonth, type UsageSort } from "@tendline/contracts";
import type { UsageWords } from "@tendline/i18n";
import { ChevronRight } from "../../icons";
import { ListFoot, SortHead, type SortColumn } from "../list-page/list-page";
import { usageRows, type UsageApp } from "./usage-tiles";
import { staffLine, UsageBadge } from "./usage-facts";

export interface UsageLinks {
  /** One row's address, for the side panel. */
  open: (id: string) => string;
  /** How this app writes a name: the office in full, the consultant app the first name and an initial. */
  name: (client: UsageLine["client"]) => string;
  /** The individual's avatar, the same as in this app's logs, so a row reads as a person in both views. */
  avatar: (name: string) => ReactNode;
  /** The office shows the UCI under the name; the consultant app never does. */
  uci: boolean;
}

/** What Usage starts sorted by: the short ones on top. */
export const USAGE_SORT_START = "result";
export const usageColumns = (w: UsageWords): Record<UsageSort, SortColumn<UsageSort>> => ({
  client: { key: "client", label: w.individual, holds: "text" },
  service: { key: "service", label: w.service, holds: "text" },
  staff: { key: "staff", label: w.staff, holds: "text" },
  authorized: { key: "authorized", label: w.step.authorized, holds: "number" },
  scheduled: { key: "scheduled", label: w.step.scheduled, holds: "number" },
  completed: { key: "completed", label: w.step.completed, holds: "number" },
  used: { key: "used", label: w.step.used, holds: "number" },
  approved: { key: "approved", label: w.step.approved, holds: "number" },
  result: { key: "result", label: w.result, holds: "result" },
});

/** D-155: the rows in the order asked. They come short first, the largest gap first, and equal ones stay in that order. */
export function sortUsage(rows: UsageLine[], { key, down }: ListSort<UsageSort>, name: (client: UsageLine["client"]) => string): UsageLine[] {
  if (key === "result") return down ? rows.toReversed() : rows;
  const text = (r: UsageLine) => (key === "client" ? name(r.client) : key === "service" ? `${r.service.name} ${r.service.code}` : key === "staff" ? (r.staff[0]?.name ?? "") : "");
  const by = (a: UsageLine, b: UsageLine) => (key === "client" || key === "service" || key === "staff" ? text(a).localeCompare(text(b)) : a.numbers[key] - b.numbers[key]);
  return rows.toSorted((a, b) => (down ? by(b, a) : by(a, b)));
}

/**
 * VISIT-31 (D-153): Service logs with View set to Usage. One row for each authorization in the month, the short ones on
 * top and tinted. It takes the logs' place; the page's search bar narrows it, a column's name sorts it, and it comes a page at a time (D-155). A row opens in the side panel.
 */
export function UsageList({ usage, app, links }: { usage: UsageMonth; app: UsageApp; links: UsageLinks }) {
  const { words: w, f, link: LinkAs } = app;
  const at = (key: string) => app.params.get(key) ?? "";
  const all = usageRows(usage, app.params).filter((r) => (!at("who") || r.who === at("who")) && (!at("result") || r.result === at("result")));
  if (!all.length) {
    return (
      <Card>
        <EmptyState size="sm" title={usage.rows.length ? w.noMatch : w.none} description={usage.rows.length ? w.noMatchText : w.noneText} />
      </Card>
    );
  }
  const sort = listSort(app.params.get("sort"), USAGE_SORTS, USAGE_SORT_START);
  const size = listSize(app.params.get("size"));
  const page = Math.min(Math.max(1, Number.parseInt(app.params.get("page") ?? "1", 10) || 1), Math.ceil(all.length / size));
  const shown = sortUsage(all, sort, links.name).slice((page - 1) * size, page * size);
  const col = usageColumns(w);
  const sorting = { now: sort, start: USAGE_SORT_START, at: app };
  const number = (r: UsageLine, step: keyof UsageLine["numbers"], className = "") => (
    <td data-label={w.step[step]} className={`text-end tabular-nums @lg:px-2 ${className}`}>{f.number(r.numbers[step], 2)}</td>
  );
  return (
      <Card>
        <Table size="sm" stack="lg">
          <thead>
            <tr>
              <SortHead column={col.client} {...sorting} />
              <SortHead column={col.service} {...sorting} className="@max-4xl:hidden" />
              <SortHead column={col.staff} {...sorting} className="@max-6xl:hidden" />
              <SortHead column={col.authorized} {...sorting} className="text-end @lg:px-2" />
              <SortHead column={col.scheduled} {...sorting} className="text-end @lg:px-2" />
              <SortHead column={col.completed} {...sorting} className="text-end @lg:px-2 @max-[63rem]:hidden" />
              <SortHead column={col.used} {...sorting} className="text-end @lg:px-2" />
              <SortHead column={col.approved} {...sorting} className="text-end @lg:px-2 @max-[63rem]:hidden" />
              <SortHead column={col.result} {...sorting} />
              <th className="@max-3xl:hidden"><span className="sr-only">{w.open}</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const name = links.name(r.client);
              return (
                <tr key={r.id} data-result={r.result} className={`row-link-host ${r.result === "short" ? "bg-warning/10 shadow-[inset_3px_0_0_var(--color-warning)]" : ""}`}>
                  <th scope="row" className="font-normal">
                    <div className="flex min-w-0 items-center gap-3">
                      {links.avatar(name)}
                      <div className="flex min-w-0 flex-col">
                      <LinkAs href={links.open(r.id)} scroll={false} className="row-link font-semibold @6xl:whitespace-nowrap" aria-label={w.row(name, `${r.service.name} ${r.service.code}`)}>{name}</LinkAs>
                      {links.uci && r.client.uci && <span className="text-sm whitespace-nowrap text-secondary">UCI {r.client.uci}</span>}
                      <span className="text-sm text-secondary @4xl:hidden">
                        {r.service.name}, <span className="font-mono">{r.service.code}</span>
                      </span>
                      </div>
                    </div>
                  </th>
                  <td className="min-w-40 @max-4xl:hidden">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-semibold">{r.service.name}</span>
                      <span className="text-sm text-secondary">
                        <span className="font-mono">{r.service.code}</span>, {w.rowUnit[r.service.unit]}
                      </span>
                    </div>
                  </td>
                  <td className="@max-6xl:hidden">
                    <div className="flex min-w-0 flex-col">
                      <span>{staffLine(r, w)}</span>
                      <span className="text-sm text-secondary">{w.role[r.who]}</span>
                    </div>
                  </td>
                  {number(r, "authorized")}
                  {number(r, "scheduled", r.result === "on_track" ? "" : "font-semibold")}
                  {number(r, "completed", "@max-[63rem]:hidden")}
                  {number(r, "used")}
                  {number(r, "approved", "@max-[63rem]:hidden")}
                  <td><UsageBadge result={r.result} gap={r.gap} words={w} f={f} /></td>
                  <td className="w-8 @max-3xl:hidden"><ChevronRight aria-hidden className="size-4 text-secondary" /></td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <div className="border-t border-base-300 px-(--card-edge) py-3">
          <ListFoot page={page} total={all.length} at={app} turn={app.turn} words={app.listWords} />
        </div>
      </Card>
  );
}
