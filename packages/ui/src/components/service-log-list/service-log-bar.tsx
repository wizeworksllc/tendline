"use client";

import { USAGE_RESULTS, USAGE_SORTS, USAGE_WHO, type ServiceLogPerson, type UsageMonth } from "@tendline/contracts";
import type { ReactNode } from "react";
import type { ListPageWords } from "@tendline/i18n";
import { ChevronsUpDown, Check, Eye, Tag, Target, UserRound, Users } from "../../icons";
import { ALL_MONTHS, FilterBar, type BarFilter, type BarOption } from "../filter-bar/filter-bar";
import { sortOptions, type SortColumn } from "../list-page/list-page";
import { usageColumns, USAGE_SORT_START } from "../usage/usage-list";
import { usageRows, type UsageApp } from "../usage/usage-tiles";

export interface ServiceLogBarProps {
  usage: UsageMonth;
  app: UsageApp;
  words: ListPageWords;
  /** The word for the status filter, and its choices with All first. */
  status: { label: string; options: BarOption[] };
  services: BarOption[];
  /** The office's consultants; the consultant app has only its own. */
  consultants?: { label: string; all: string; options: BarOption[] };
  /** What the logs can be sorted by, and how the view starts (D-155). */
  sorts: { columns: SortColumn[]; start: string };
  quick: { label: string; changes: Record<string, string> }[];
  /** The individual the logs are narrowed to. */
  client: ServiceLogPerson | null;
  /** How many logs the filters leave. */
  total: number;
  name: (client: ServiceLogPerson) => string;
  /** The office shows the UCI beside a name; the consultant app never does. */
  uci: boolean;
  /** The individuals the words match. The words go in a request body. */
  find: (words: string) => Promise<ServiceLogPerson[]>;
  /** D-169: the other filters of this list: the office's regions. */
  more?: BarFilter[];
  /** The view buttons (List, Week, Day, Map), joined on before Filters. */
  children?: ReactNode;
  /** In a phone's menu, under the filters: Export. */
  foot?: ReactNode;
}

/** D-154: the search bar of Service logs, the same in the office and the consultant app: it changes the numbers and the list. */
export function ServiceLogBar({ usage, app, words: w, status, services, consultants, sorts, quick, client, total, name, uci, find, more = [], children, foot }: ServiceLogBarProps) {
  const u = app.words;
  const { params, f } = app;
  const showUsage = params.get("show") === "usage";
  const now = usage.today.slice(0, 7);
  const asked = params.get("month");
  // Usage is worked out a month at a time, so All months shows this one there.
  const month = asked === ALL_MONTHS && !showUsage ? ALL_MONTHS : usage.month;
  const rows = usageRows(usage, params);
  const staff = [...new Map(usage.rows.flatMap((r) => r.staff).map((s) => [s.id, s.name]))].sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => ({ value, label }));
  const service: BarFilter = { key: "service", label: u.service, icon: Tag, options: [{ value: "", label: u.allServices }, ...services] };
  // The same choice as the buttons on the large tile (D-156): the logs follow it too.
  const who: BarFilter = { key: "who", label: u.who, icon: Users, options: [{ value: "", label: u.everyone }, ...USAGE_WHO.map((x) => ({ value: x, label: u.cards[x] }))] };
  const filters: BarFilter[] = [
    // The choices of one list mean nothing in the other.
    { key: "show", label: u.show, icon: Eye, menu: true, resets: ["view", "result", "sort", ...(consultants ? [] : ["staff"])], options: [{ value: "", label: u.logs }, { value: "usage", label: u.usage }] },
    ...(showUsage
      ? [
          service,
          { key: "staff", label: u.consultant, icon: UserRound, options: [{ value: "", label: u.allConsultants }, ...staff] },
          who,
          { key: "result", label: u.result, icon: Target, options: [{ value: "", label: u.results.all, count: rows.length }, ...USAGE_RESULTS.map((r) => ({ value: r, label: u.results[r], count: rows.filter((x) => x.result === r).length }))] },
        ]
      : [
          service,
          ...(consultants ? [{ key: "staff", label: consultants.label, icon: UserRound, options: [{ value: "", label: consultants.all }, ...consultants.options] }] : []),
          who,
          { key: "view", label: status.label, icon: Check, start: "all", options: status.options },
          ...more,
        ]),
  ];
  const by = showUsage ? { columns: USAGE_SORTS.map((k) => usageColumns(u)[k]), start: USAGE_SORT_START } : sorts;
  filters.push({ key: "sort", label: w.list.sort, icon: ChevronsUpDown, sort: true, start: by.start, options: sortOptions(by.columns, w.list) });
  const chosen = client ?? usage.rows.find((r) => r.client.id === params.get("client"))?.client ?? null;
  const people = async (typed: string) => (await find(typed)).map((c) => ({ id: c.id, name: name(c), detail: uci && c.uci ? `UCI ${c.uci}` : undefined }));
  const only = (result: "short" | "over") => ({ show: "usage", view: "", who: "", result, ...(asked === ALL_MONTHS ? { month: "" } : {}) });
  const shown = rows.filter((r) => (!params.get("who") || r.who === params.get("who")) && (!params.get("result") || r.result === params.get("result"))).length;
  return (
    <FilterBar
      path={app.path}
      params={params}
      navigate={app.navigate}
      words={w.bar}
      filters={filters}
      month={{ value: month, now, all: !showUsage, name: (m) => f.label(f.month(m)), short: (m) => f.label(f.monthYear(m)) }}
      quick={[...quick, { label: u.results.short, changes: only("short") }, { label: u.results.over, changes: only("over") }]}
      person={{ chosen: chosen && name(chosen), find: people }}
      show={showUsage ? w.logs.showUsage(shown) : w.logs.showLogs(total)}
      foot={foot}
    >
      {children}
    </FilterBar>
  );
}
