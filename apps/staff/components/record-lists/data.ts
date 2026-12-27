import { cache } from "react";
import type { ApprovalList, ApprovalListQuery, NoteScope, ServiceLogScope, TeamNoteQuery, TeamNotes } from "@tendline/contracts";
import { api } from "@/lib/api";

const query = (f: object) => new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
const SHORT = "10";

/** D-161: the service logs of one record. null: the reader may not open the agency's logs. The API audits the read. */
export async function listRecordLogs(scope: ServiceLogScope, f: ApprovalListQuery): Promise<ApprovalList | null> {
  const res = await api(`/approvals?${query({ ...f, [scope.of]: scope.id })}`);
  if (res.status === 403) return null;
  if (!res.ok) throw new Error(`GET /approvals failed with ${res.status}`);
  return (await res.json()) as ApprovalList;
}
/** The newest ones and how many there are, for a record's first tab and the tab's number. Asked once a page. */
const newestLogs = cache((of: ServiceLogScope["of"], id: string) => listRecordLogs({ of, id }, { view: "all", size: SHORT }));
export const recentLogs = (scope: ServiceLogScope) => newestLogs(scope.of, scope.id);

const NOTES = { client: "/me/clients", facility: "/me/places/partners", center: "/me/places/centers" } satisfies Record<NoteScope["of"], string>;
/** VISIT-20, D-161: the submitted notes of one record. null: the reader may not read whole notes, or there is no such record. */
export async function listRecordNotes(scope: NoteScope, f: TeamNoteQuery): Promise<TeamNotes | null> {
  const res = await api(`${NOTES[scope.of]}/${encodeURIComponent(scope.id)}/notes?${query(f)}`);
  if (res.status === 403 || res.status === 404) return null;
  if (!res.ok) throw new Error(`GET ${NOTES[scope.of]}/:id/notes failed with ${res.status}`);
  return (await res.json()) as TeamNotes;
}
const newestNotes = cache((of: NoteScope["of"], id: string) => listRecordNotes({ of, id }, { size: SHORT }));
export const recentNotes = (scope: NoteScope) => newestNotes(scope.of, scope.id);
