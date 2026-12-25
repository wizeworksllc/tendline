// One of the consultant's own visits, for the visit, check-in and check-out screens.
import { notFound } from "next/navigation";
import type { MyVisit } from "@tendline/contracts";
import { api } from "@/lib/api";

export async function myVisit(id: string): Promise<MyVisit> {
  const res = await api(`/me/visits/${id}`);
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /me/visits/:id failed with ${res.status}`);
  return (await res.json()) as MyVisit;
}

/** Where a visit opens (D-152): the side panel before it starts, its own screen while it runs, its service log once it is checked out. */
export const visitPath = (v: { id: string; status: string; checkOut: unknown }) =>
  v.status === "scheduled" ? `/visits/${v.id}` : v.status === "in_progress" && !v.checkOut ? `/visits/${v.id}/run` : `/visits/${v.id}/service-log`;
