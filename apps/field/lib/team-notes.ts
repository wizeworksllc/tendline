import { notFound } from "next/navigation";
import type { TeamNotes } from "@tendline/contracts";
import { api } from "./api";

/** VISIT-20: signed notes about a person or at a facility. Null for a role that does not read whole notes (Billing). */
export async function teamNotes(path: string): Promise<TeamNotes | null> {
  const res = await api(path);
  if (res.status === 403) return null;
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET team notes failed with ${res.status}`);
  return (await res.json()) as TeamNotes;
}
