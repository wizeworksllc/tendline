import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { CenterWork } from "@tendline/contracts";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import { SortHead } from "@/components/list-parts";
import { StateLabel } from "@/components/state-label";
import { monthShort } from "@/lib/billing";
import { getWords } from "@/lib/lang";
import { briefWhere, centerBadge, centerPage, monthCents, monthText } from "./centers";
import { CENTER_SORT_START, centerColumns, type CenterSort } from "./filters";

/** What the list's search reads: the name, the short name and the counties. */
export const centerText = (c: Pick<CenterWork, "name" | "shortName" | "counties">) => [c.name, c.shortName, ...c.counties].filter(Boolean).join(" ");

/**
 * One row a center; one kept only for its old invoices says so. A row opens its center.
 * assigned: whether the reader sees who is assigned. Billing does not: the column is left out, not shown empty.
 */
export async function CentersTable({ items, lastMonth, assigned }: { items: CenterWork[]; lastMonth: string; assigned: boolean }) {
  const { lang, t, f } = await getWords();
  const w = t.office.centers;
  const columns = centerColumns(t, f.label(w.invoiceOf(monthShort(lastMonth, lang))));
  const head = (key: CenterSort, className?: string) => <SortHead column={columns[key]} start={CENTER_SORT_START} {...(className ? { className } : {})} />;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            {head("name")}
            {head("clients", "hidden text-end @2xl:table-cell")}
            {head("ending", "hidden text-end @3xl:table-cell")}
            {assigned && head("assigned", "hidden @4xl:table-cell")}
            {head("invoice", "hidden @2xl:table-cell")}
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((c) => (
            <RowShown key={c.id} id={c.id}>
              <CenterRow c={c} lastMonth={lastMonth} assigned={assigned} />
            </RowShown>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

async function CenterRow({ c, lastMonth, assigned }: { c: CenterWork; lastMonth: string; assigned: boolean }) {
  const { lang, t, f } = await getWords();
  const w = t.office.centers;
  const quiet = <span className="text-secondary">{w.quiet}</span>;
  const badge = c.active ? centerBadge(c, lastMonth, lang) : { text: w.retired, tone: "muted" as const };
  const [first, ...others] = c.assigned ?? [];
  const cents = c.last ? monthCents(c.last) : 0;
  const state = c.last && monthText(c.last, lang);
  return (
    <tr className="row-link-host">
      <th scope="row" className="font-normal">
        <span className="flex flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link href={centerPage(c.id)} className="link link-hover font-semibold row-link">{c.name}</Link>
            {badge && <StateLabel {...badge} />}
          </span>
          <span className="text-sm text-secondary">{briefWhere(c, lang)}</span>
          {/* With no room for the columns, the two numbers people look for go under the name. */}
          <span className="@2xl:hidden">{[w.individualsN(c.activeClients), cents > 0 && `${f.money(cents)}, ${state}`].filter(Boolean).join(" · ")}</span>
        </span>
      </th>
      <td className="hidden text-end tabular-nums @2xl:table-cell">{c.activeClients || quiet}</td>
      <td className="hidden text-end tabular-nums @3xl:table-cell">{c.ending || quiet}</td>
      {assigned && <td className="hidden @4xl:table-cell">{first ? (others.length ? w.andMore(first, others.length) : first) : quiet}</td>}
      <td className="hidden @2xl:table-cell">
        <span className="flex flex-col gap-0.5">
          {cents > 0 && <span className="whitespace-nowrap tabular-nums">{f.money(cents)}</span>}
          <span className="text-sm text-secondary">{state}</span>
        </span>
      </td>
      <OpenCell />
    </tr>
  );
}
