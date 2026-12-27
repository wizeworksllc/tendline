import { cache } from "react";
import type { MyTime, MyTravel, PersonTime, PersonTravel, PersonWeek, TeamTravel, TeamWeek, TimeEntryView, TimeReview, TimeReviewView } from "@tendline/contracts";
import { listSize } from "@tendline/contracts";
import { api } from "@/lib/api";

async function read<T>(path: string): Promise<T> {
  const res = await api(path);
  if (!res.ok) throw new Error(`GET ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

/** A record the reader may not open reads as missing: null, not an error. */
async function maybe<T>(path: string): Promise<T | null> {
  const res = await api(path);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

const q = (o: Record<string, string | undefined>) => {
  const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]).toString();
  return s ? `?${s}` : "";
};

/** TIME-01: the signed-in person's own time; with `week`, that week of hours (D-101). */
export const getMyTime = cache((week?: string): Promise<MyTime> => read(`/me/time${q({ week })}`));

/** TIME-03, D-159: a page of the time the reader approves, in one view, with the open pay period. */
export const getTimeReview = (f: { view: TimeReviewView; staff?: string | undefined; sort?: string | undefined; size?: string | undefined; page?: string | undefined }): Promise<TimeReview> => read(`/time${q({ ...f, size: String(listSize(f.size)) })}`);

/** TIME-03 (D-103): one entry with the rest of that person's day. */
export const getTimeEntry = cache((id: string): Promise<TimeEntryView | null> => maybe(`/time/${encodeURIComponent(id)}`));

/** TIME-01 (D-103): the week of everyone whose time the reader approves. */
export const getTeamWeek = cache((week?: string, team?: string): Promise<TeamWeek> => read(`/time/team${q({ week, team })}`));

/** TIME-01 (D-103): one person's week. */
export const getPersonWeek = cache((id: string, week?: string): Promise<PersonWeek | null> => maybe(`/time/people/${encodeURIComponent(id)}${q({ week })}`));

/** D-161: one person's days and entries for their staff record; null when their time is not the reader's to approve. */
export const getPersonDays = cache(async (id: string): Promise<PersonTime | null> => {
  const res = await api(`/time/people/${encodeURIComponent(id)}/days`);
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`GET /time/people/:id/days failed with ${res.status}`);
  return (await res.json()) as PersonTime;
});

/** EXP-05 (D-103): a month of everyone's mileage and expenses. */
export const getTeamTravel = cache((month?: string): Promise<TeamTravel> => read(`/travel/team${q({ month })}`));

/** EXP-05 (D-103): one person's month of trips. */
export const getPersonTravel = cache((id: string, month?: string): Promise<PersonTravel | null> => maybe(`/travel/people/${encodeURIComponent(id)}${q({ month })}`));

/** EXP-05: the reader's own month of trips. */
export const getMyTravel = cache((month?: string): Promise<MyTravel> => read(`/me/travel${q({ month })}`));
