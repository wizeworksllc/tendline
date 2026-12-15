"use server";
// TEN-02: Settings: Domains. The API checks the Owner, the address and the DNS;
// these only carry the call and turn a refusal into its words.
import { revalidatePath } from "next/cache";
import type { ApiError, DomainInput, DomainSetupRow } from "@tendline/contracts";
import { api } from "@/lib/api";

/** A refusal the person can act on: a rule (400), a role (403), gone (404), or too many tries (429). */
const SAYS = new Set([400, 403, 404, 429]);

async function call(path: string, method: string, body?: unknown): Promise<{ error: string } | { res: Response }> {
  const res = await api(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  if (SAYS.has(res.status)) return { error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`${method} ${path} failed with ${res.status}`);
  return { res };
}

export async function addDomain(input: DomainInput): Promise<{ error: string } | { id: string }> {
  const out = await call("/settings/domains", "POST", { host: input.host, kind: input.kind });
  if ("error" in out) return out;
  revalidatePath("/settings/domains");
  return { id: ((await out.res.json()) as { id: string }).id };
}

/** By itself every 30 s, or from "Check now". The page is read again only once the address connects. */
export async function checkDomain(id: string, manual: boolean): Promise<DomainSetupRow | { error: string }> {
  const out = await call(`/settings/domains/${id}/check`, "POST", { manual });
  return "error" in out ? out : ((await out.res.json()) as DomainSetupRow);
}

export async function sendDomainSteps(id: string, email: string): Promise<string | null> {
  const out = await call(`/settings/domains/${id}/send`, "POST", { email });
  return "error" in out ? out.error : null;
}

export async function removeDomain(id: string): Promise<string | null> {
  const out = await call(`/settings/domains/${id}`, "DELETE");
  if ("error" in out) return out.error;
  revalidatePath("/settings/domains");
  return null;
}
