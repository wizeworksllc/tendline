import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { CenterWork, CenterWorkList } from "@tendline/contracts";
import { RowMatch } from "@/components/row-search";
import { StateLabel } from "@/components/state-label";
import { monthShort } from "@/lib/billing";
import { getWords } from "@/lib/lang";
import { briefWhere, centerBadge, centerPage, monthCents, monthText } from "./centers";

/** What the list's search reads: the name, the short name and the counties. */
export const centerText = (c: Pick<CenterWork, "name" | "shortName" | "counties">) => [c.name, c.shortName, ...c.counties].filter(Boolean).join(" ");

/**
 * The centers in use, then those kept only for their old invoices (the Status filter shows one or the other,
 * D-131). A row opens its center; the search above hides the rows that do not hold its words.
 */
export async function CentersTable({ list: { items, lastMonth } }: { list: CenterWorkList }) {
  const { lang, t, f } = await getWords();
  const w = t.office.centers;
  const used = items.filter((c) => c.active);
  const retired = items.filter((c) => !c.active);
  // Billing does not see who is assigned: the column is left out, not shown empty.
  const assigned = items.some((c) => c.assigned);
  const columns = 4 + Number(assigned);
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            <th scope="col">{w.center}</th>
            <th scope="col" className="hidden text-end @2xl:table-cell">{w.individuals}</th>
            <th scope="col" className="hidden text-end @3xl:table-cell">{w.endingSoon}</th>
            {assigned && <th scope="col" className="hidden @4xl:table-cell">{w.assigned}</th>}
            <th scope="col" className="hidden @2xl:table-cell">{f.label(w.invoiceOf(monthShort(lastMonth, lang)))}</th>
          </tr>
        </thead>
        {used.length > 0 && (
          <tbody>
            {used.map((c) => (
              <RowMatch key={c.id} text={centerText(c)}>
                <CenterRow c={c} lastMonth={lastMonth} assigned={assigned} />
              </RowMatch>
            ))}
          </tbody>
        )}
        {retired.length > 0 && (
          <tbody>
            <tr className="bg-base-200">
              <th scope="rowgroup" colSpan={columns} className="text-start font-normal">
                <span className="font-semibold">{w.retired}</span> <span className="text-secondary">{w.retiredText}</span>
              </th>
            </tr>
            {retired.map((c) => (
              <RowMatch key={c.id} text={centerText(c)}>
              <tr className="row-link-host">
                <th scope="row" colSpan={columns} className="font-normal">
                  <span className="flex flex-col gap-0.5">
                    <Link href={centerPage(c.id)} className="link link-hover self-start font-semibold row-link">{c.name}</Link>
                    <span className="text-sm text-secondary">{briefWhere(c, lang)}</span>
                  </span>
                </th>
              </tr>
              </RowMatch>
            ))}
          </tbody>
        )}
      </Table>
    </Card>
  );
}

async function CenterRow({ c, lastMonth, assigned }: { c: CenterWork; lastMonth: string; assigned: boolean }) {
  const { lang, t, f } = await getWords();
  const w = t.office.centers;
  const quiet = <span className="text-secondary">{w.quiet}</span>;
  const badge = centerBadge(c, lastMonth, lang);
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
    </tr>
  );
}
