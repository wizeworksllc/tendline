import { cache } from "react";
import { LIST_SIZES, type MyServiceLogs, type NoteScope, type ServiceLogAttention, type TeamNoteQuery, type TeamNotes } from "@tendline/contracts";
import { read } from "@/lib/read";
import { teamNotes } from "@/lib/team-notes";

/** Whose lists they are: one individual, one community partner or one Regional Center. */
export type RecordScope = NoteScope;

const query = (f: object) => new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
const SHORT = String(LIST_SIZES[0]);

/** D-161: the reader's own service logs about one record. The API audits the read. */
export const listRecordLogs = (scope: RecordScope, f: object) => read<MyServiceLogs>(`/me/service-logs?${query({ ...f, [scope.of]: scope.id })}`);
/** The newest ones and how many there are, for a record's first tab and the tab's number. Asked once a page. */
const newestLogs = cache((of: RecordScope["of"], id: string) => listRecordLogs({ of, id }, { sort: "-visit", size: SHORT }));
export const recentLogs = (scope: RecordScope) => newestLogs(scope.of, scope.id);
/** D-154: what the reader still owes here, for the pill over the page. */
export const owedLogs = (scope: RecordScope) => read<ServiceLogAttention>(`/me/service-logs/attention?${query({ [scope.of]: scope.id })}`);

const NOTES = { client: "/me/clients", facility: "/me/places/partners", center: "/me/places/centers" } satisfies Record<RecordScope["of"], string>;
/** VISIT-20, D-161: the team's submitted notes of one record. null: the reader's role does not read whole notes. */
export const listRecordNotes = (scope: RecordScope, f: TeamNoteQuery): Promise<TeamNotes | null> => teamNotes(`${NOTES[scope.of]}/${encodeURIComponent(scope.id)}/notes?${query(f)}`);
const newestNotes = cache((of: RecordScope["of"], id: string) => listRecordNotes({ of, id }, { size: SHORT }));
export const recentNotes = (scope: RecordScope) => newestNotes(scope.of, scope.id);
