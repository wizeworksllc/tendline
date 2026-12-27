import { cache } from "react";
import { notFound } from "next/navigation";
import type { MyClient, MyClientGoals, MyClientList, MyClientPlans, MyClientProfile, MyClientVisits } from "@tendline/contracts";
import { api } from "@/lib/api";
import { read, readOne } from "@/lib/read";

/** VISIT-15: the consultant's own clients. */
export const myClients = () => read<MyClientList>("/me/clients");

/** One of the consultant's clients; null when it is not theirs. Asked once per request, so opening it is one line in the audit log. */
export const myClient = cache(async (id: string): Promise<MyClient | null> => {
  const res = await api(`/me/clients/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /me/clients/:id failed with ${res.status}`);
  return (await res.json()) as MyClient;
});

/** VISIT-23: the person whose page this is, or the Not found page. */
export async function person(id: string): Promise<MyClient> {
  return (await myClient(id)) ?? notFound();
}

const part = <T>(id: string, rest: string) => readOne<T>(`/me/clients/${encodeURIComponent(id)}/${rest}`);

export const personGoals = (id: string) => part<MyClientGoals>(id, "goals");
export const personPlans = (id: string) => part<MyClientPlans>(id, "plans");
/** The team's coming visits (D-161). */
export const personVisits = (id: string) => part<MyClientVisits>(id, "visits");
export const personProfile = (id: string) => part<MyClientProfile>(id, "profile");
