// The Incidents page's own rules (QA-02, D-100): its addresses, and the
// headings the rows go under.
import type { FieldIncidentTab, IncidentRow } from "@tendline/contracts";

/**
 * The page's address: the tab, the incident open beside the list, the individual
 * the list is narrowed to, and the report form (`report`: "new", or an incident
 * to change). `about`: the individual a new report starts with.
 */
export function incidentsHref(view: FieldIncidentTab, o: { open?: string; client?: string | null; report?: string; about?: string } = {}): string {
  const q = new URLSearchParams({
    ...(view === "waiting" ? {} : { view }),
    ...(o.client ? { client: o.client } : {}),
    ...(o.open ? { open: o.open } : {}),
    ...(o.report ? { report: o.report } : {}),
    ...(o.about ? { about: o.about } : {}),
  });
  return q.size ? `/incidents?${q}` : "/incidents";
}

/** "byYou" and "aboutYours" on Waiting; a month ("YYYY-MM") on Reviewed and All. */
export type IncidentHeading = "byYou" | "aboutYours" | `${number}-${number}`;

type Dated = Pick<IncidentRow, "occurredAt" | "mine">;

const newestFirst = (a: Dated, b: Dated) => {
  const x = `${a.occurredAt.day} ${a.occurredAt.time}`;
  const y = `${b.occurredAt.day} ${b.occurredAt.time}`;
  return x < y ? 1 : x > y ? -1 : 0;
};

/** The rows under their headings, newest first: on Waiting the reader's own reports, then the rest; on Reviewed and All by month. */
export function groupIncidents<T extends Dated>(rows: T[], view: FieldIncidentTab): { heading: IncidentHeading; rows: T[] }[] {
  const sorted = [...rows].sort(newestFirst);
  if (view === "waiting") {
    return (
      [
        ["byYou", sorted.filter((x) => x.mine)],
        ["aboutYours", sorted.filter((x) => !x.mine)],
      ] as const
    )
      .filter(([, xs]) => xs.length)
      .map(([heading, xs]) => ({ heading, rows: xs }));
  }
  const out: { heading: IncidentHeading; rows: T[] }[] = [];
  for (const x of sorted) {
    const month = x.occurredAt.day.slice(0, 7) as IncidentHeading;
    const last = out.at(-1);
    if (last?.heading === month) last.rows.push(x);
    else out.push({ heading: month, rows: [x] });
  }
  return out;
}
