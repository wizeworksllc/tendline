import Link from "next/link";
import { Progress } from "@wizeworks/silicaui-react";

export interface Meter {
  key: string;
  label: string;
  href: string;
  value: number;
  /** The limit the bar fills to. Null when there is none: the row shows the figure and a note instead of a bar. */
  max: number | null;
  figure: string;
  /** Said when there is no limit, as "No target". */
  missing?: React.ReactNode;
}

/**
 * A meter list (dataviz "choosing a form"): one row per name, each a bar
 * against its own limit with the figure beside it. Bars line up once the list
 * itself is 32rem wide; narrower, the bar drops under the name. One colour: the figure and the
 * table beside it carry the meaning, so no reader depends on colour.
 * compact: always the stacked rows, for a narrow card such as Today's side column.
 */
export function MeterList({ meters, label, compact = false }: { meters: Meter[]; label: string; compact?: boolean }) {
  const wide = !compact;
  return (
    <ul aria-label={label} className="@container flex flex-col gap-3.5">
      {meters.map((m) => (
        <li key={m.key} className={`row-link-host -mx-2 grid rounded-field px-2 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 ${wide ? "@lg:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_8rem] @3xl:grid-cols-[minmax(0,18rem)_minmax(0,1fr)_8rem]" : ""}`}>
          <Link href={m.href} className="link link-hover truncate font-medium row-link" title={m.label}>{m.label}</Link>
          <span className={`text-end tabular-nums ${wide ? "@lg:order-last" : ""}`}>{m.figure}</span>
          {m.max !== null && m.max > 0 ? (
            <Progress
              value={Math.min(m.value, m.max)}
              max={m.max}
              color="primary"
              size="xl"
              aria-label={`${m.label}: ${m.figure}`}
              className={`col-span-2 w-full ${wide ? "@lg:col-span-1" : ""}`}
            />
          ) : (
            <span className={`col-span-2 text-sm text-secondary ${wide ? "@lg:col-span-1" : ""}`}>{m.missing}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
