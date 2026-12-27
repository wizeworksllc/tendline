"use client";

import { rowMatches, useListSearch } from "@tendline/ui/list-rows";
import { useWords } from "@/components/lang";
import { dollars } from "@/lib/format";

interface Counted {
  /** What the search reads, as the list's own rows give it. */
  text: string;
  lines: number;
  units: number;
  amountCents: number;
}

/** BILL-01: the foot of the worksheet: the whole month on every page, or what the words typed in the search bar find. codes: the table by service code, which counts its lines. */
export function ShownTotals({ rows, codes = false }: { rows: Counted[]; codes?: boolean }) {
  const { t, f } = useWords();
  const s = t.office.sheet;
  const words = useListSearch()?.words.trim() ?? "";
  const shown = words ? rows.filter((r) => rowMatches(r.text, words)) : rows;
  const sum = (key: "lines" | "units" | "amountCents") => shown.reduce((n, r) => n + r[key], 0);
  const units = <td data-label={t.office.billing.units} className="text-end tabular-nums">{f.number(sum("units"), 2)}</td>;
  return (
    <tfoot>
      <tr>
        <th scope="row">{words ? s.shownTotal : s.total}</th>
        {codes ? (
          <>
            <td data-label={s.linesCol} className="text-end tabular-nums">{sum("lines")}</td>
            {units}
          </>
        ) : (
          <>
            <td className="@max-xl:hidden" />
            <td className="@max-xl:hidden" />
            {units}
            <td className="hidden @4xl:table-cell" />
          </>
        )}
        <td data-label={t.office.billing.amount} className="text-end tabular-nums">{dollars(sum("amountCents"))}</td>
      </tr>
    </tfoot>
  );
}
