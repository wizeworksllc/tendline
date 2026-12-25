// The Incidents page's own rules (QA-02, D-100): its addresses, and the
// headings the rows go under.
import type { FieldIncidentTab, IncidentRow } from "@tendline/contracts";

/**
 * The page's address: the tab, the incident open on its own page, and the individual
 * the list is narrowed to.
 */
export function incidentsHref(view: FieldIncidentTab, o: { open?: string; client?: string | null } = {}): string {
  const q = new URLSearchParams({
    ...(view === "waiting" ? {} : { view }),
    ...(o.client ? { client: o.client } : {}),
    ...(o.open ? { open: o.open } : {}),
  });
  return q.size ? `/incidents?${q}` : "/incidents";
}

/** D-152: the report form, in a modal over any page. `about`: the individual it starts with. */
export const reportHref = (about?: string | null) => `/incidents/new${about ? `?${new URLSearchParams({ client: about })}` : ""}`;
export const editIncidentHref = (id: string) => `/incidents/${id}/edit`;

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
