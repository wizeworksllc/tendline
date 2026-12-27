import { cache } from "react";
import type {
  ClientGoals,
  GoalDetail,
  ClientAvailability, ClientCardSheet, ClientContacts, ClientDiagnoses, ClientReportDeadlines, ClientDetail, ClientDocuments, ClientList, ClientListQuery, ClientListScope, ClientOverview, ClientPlans, ClientTeam, ClientVisitRange, ClientVisits, RenewalDraft, StaffMember,
} from "@tendline/contracts";
import { api } from "@/lib/api";

export type ClientFilters = ClientListQuery & ClientListScope;

export async function listClients(f: ClientFilters): Promise<ClientList> {
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/clients?${params}`);
  if (!res.ok) throw new Error(`GET /clients failed with ${res.status}`);
  return (await res.json()) as ClientList;
}

/** One client, or null when this agency has none with that ID. The API audits the read (PLAT-03). */
export const getClient = cache(async (id: string): Promise<ClientDetail | null> => {
  const res = await api(`/clients/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /clients/:id failed with ${res.status}`);
  return (await res.json()) as ClientDetail;
});

export const listStaff = cache(async (role?: string): Promise<StaffMember[]> => {
  const res = await api(`/staff${role ? `?role=${encodeURIComponent(role)}` : ""}`);
  if (!res.ok) throw new Error(`GET /staff failed with ${res.status}`);
  return ((await res.json()) as { items: StaffMember[] }).items;
});

async function read<T>(path: string): Promise<T | null> {
  const res = await api(path);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET ${path.split("?")[0]} failed with ${res.status}`);
  return (await res.json()) as T;
}

/** The record's first tab: the card, recent visits, current plans and the pace of units (CLIENT-01). */
export const getOverview = cache((id: string) => read<ClientOverview>(`/clients/${encodeURIComponent(id)}/overview`));

/** The client's visits for a period, newest first. */
export const getClientVisits = cache((id: string, range: ClientVisitRange | undefined, page: string | undefined) => {
  const p = new URLSearchParams();
  if (range) p.set("range", range);
  if (page) p.set("page", page);
  return read<ClientVisits>(`/clients/${encodeURIComponent(id)}/visits${p.size ? `?${p}` : ""}`);
});

/** AUTH-06: a starting point for a renewal request: the next period, units at the rate used so far, and the coordinator. */
export const getRenewalDraft = cache((id: string, authId: string) =>
  read<RenewalDraft>(`/clients/${encodeURIComponent(id)}/authorizations/${encodeURIComponent(authId)}/renewal-draft`),
);

/** Every version of the client's plans (CLIENT-02). */
export const getClientPlans = cache((id: string) => read<ClientPlans>(`/clients/${encodeURIComponent(id)}/plans`));

/** RPT-01, RPT-02: the client's report schedules and the reports they made. */
export const getReportDeadlines = cache((id: string) => read<ClientReportDeadlines>(`/clients/${encodeURIComponent(id)}/report-deadlines`));

/** GOAL-01: the client's goals, each with its latest value. */
export const getGoals = cache((id: string) => read<ClientGoals>(`/clients/${encodeURIComponent(id)}/goals`));

/** GOAL-04: one goal, its values over the last months (0 is every visit) and its changes. */
export const getGoal = cache((goalId: string, months: number) => read<GoalDetail>(`/goals/${encodeURIComponent(goalId)}?months=${months}`));

/** The client's team besides the BCBA supervisor, current and past (CLIENT-05). */
export const getTeam = cache((id: string) => read<ClientTeam>(`/clients/${encodeURIComponent(id)}/team`));

/** The people the agency may reach about the client (CLIENT-01). */
export const getContacts = cache((id: string) => read<ClientContacts>(`/clients/${encodeURIComponent(id)}/contacts`));

/** CLIENT-09: what the client is diagnosed with. The API audits the read. */
export const getDiagnoses = cache((id: string) => read<ClientDiagnoses>(`/clients/${encodeURIComponent(id)}/diagnoses`));

/** Files on the record, newest first (CLIENT-07). The API audits the read. */
export const getDocuments = cache((id: string) => read<ClientDocuments>(`/clients/${encodeURIComponent(id)}/documents`));

/** CLIENT-04: the client's card to print, and the cards before it. The API audits the read. */
export const getCardSheet = cache((id: string) => read<ClientCardSheet>(`/clients/${encodeURIComponent(id)}/card`));

/** SCHED-04: the client's times; null when the reader may not see them. */
export const getClientHours = cache(async (id: string): Promise<ClientAvailability | null> => {
  const res = await api(`/clients/${encodeURIComponent(id)}/availability`);
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`GET /clients/:id/availability failed with ${res.status}`);
  return (await res.json()) as ClientAvailability;
});
