"use server";

import type { MyServiceLogs, ServiceLogListSearch, TeamNoteSearch, TeamNotes } from "@tendline/contracts";
import { api } from "@/lib/api";

async function search<T>(path: string, body: object): Promise<T> {
  const res = await api(path, { method: "POST", body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`POST ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}
/** D-161: a record's service logs that hold the words typed. They go in the request's body, never in an address. */
export const findRecordLogs = async (f: ServiceLogListSearch): Promise<MyServiceLogs> => search("/me/service-logs/list", f);
export const findRecordNotes = async (f: TeamNoteSearch): Promise<TeamNotes> => search("/me/team-notes/search", f);
