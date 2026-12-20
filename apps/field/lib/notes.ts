// The Session notes page's own rules (VISIT-19, D-99): its addresses, and the
// weeks the approved notes fall under.
import { NOTE_OWED_GROUPS, type MyNoteRow, type NoteView, type VisitSummary } from "@tendline/contracts";
import { addDays, mondayOf } from "./days";

/** The list's address: the tab, a note opened beside it, and Approved's individual. */
export function notesHref(view: NoteView, opts: { open?: string; client?: string | null } = {}): string {
  const q = new URLSearchParams({ ...(view === "todo" ? {} : { view }), ...(opts.client ? { client: opts.client } : {}), ...(opts.open ? { open: opts.open } : {}) });
  return q.size ? `/notes?${q}` : "/notes";
}

export type NoteHeading = MyNoteRow["group"] | "thisWeek" | "lastWeek" | "earlier";

/** The parts of a row these rules read. */
type NoteFacts = Pick<MyNoteRow, "group" | "approvedAt"> & { visit: Pick<VisitSummary, "id" | "scheduledStart"> };

/** The day an approved note counts from: the day it was approved, else the visit's. */
const approvedDay = (n: NoteFacts) => (n.approvedAt ?? n.visit.scheduledStart).day;

/** The rows under their headings, in the order the API gave them. Approved goes by the week it was approved. */
export function groupNotes<T extends NoteFacts>(rows: T[], today: string): { heading: NoteHeading; rows: T[] }[] {
  const monday = mondayOf(today);
  const out: { heading: NoteHeading; rows: T[] }[] = [];
  for (const n of rows) {
    const day = approvedDay(n);
    const heading: NoteHeading = n.group !== "approved" ? n.group : day >= monday ? "thisWeek" : day >= addDays(monday, -7) ? "lastWeek" : "earlier";
    const last = out.at(-1);
    if (last?.heading === heading) last.rows.push(n);
    else out.push({ heading, rows: [n] });
  }
  return out;
}

/** The note to open after this one is signed: the next one still owed, else none. */
export function nextOwed(rows: NoteFacts[], id: string): string | null {
  const owed = rows.filter((n) => (NOTE_OWED_GROUPS as readonly string[]).includes(n.group));
  const at = owed.findIndex((n) => n.visit.id === id);
  return (owed.slice(at + 1).find((n) => n.visit.id !== id) ?? owed.find((n) => n.visit.id !== id))?.visit.id ?? null;
}
