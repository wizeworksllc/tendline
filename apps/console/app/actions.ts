"use server";
// Every change the console makes goes through these (D-32). The API checks
// the operator's role and the two-person rule; these only carry the form.
import { redirect } from "next/navigation";
import type { ApiError, DomainInput, DomainSetupRow, OperatorRequestKind, SupportLink, TenantDetail, TenantFlag } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { api } from "@/lib/api";
import { act, submit } from "@/lib/submit";

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

/** TEN-07: a new agency, then straight to its page to add an address and an Owner. */
export async function createTenant(prev: FormState, form: FormData): Promise<FormState> {
  const body = { name: field(form, "name"), slug: field(form, "slug").toLowerCase(), defaultLanguage: field(form, "defaultLanguage"), timeZone: field(form, "timeZone") };
  const { state, res } = await submit(prev, form, { path: "/platform/tenants", method: "POST", body });
  if (!state.error) redirect(`/tenants/${((await res.json()) as TenantDetail).slug}`);
  return state;
}

/** TEN-02, TEN-07: an address the agency's apps answer on. Its id, so the page opens its setup steps. */
export async function addDomain(tenantId: string, input: DomainInput): Promise<{ error: string } | { id: string }> {
  const res = await api(`/platform/tenants/${tenantId}/domains`, { method: "POST", body: JSON.stringify({ host: input.host, kind: input.kind }) });
  if (!res.ok && res.status < 500) return { error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`POST domains failed with ${res.status}`);
  return { id: ((await res.json()) as { addedDomainId: string }).addedDomainId };
}

/** TEN-02: a DNS check, by itself every 30 s or from "Check now". The page is read again only once the address connects. */
export async function checkDomain(domainId: string, manual: boolean): Promise<DomainSetupRow | { error: string }> {
  const res = await api(`/platform/domains/${domainId}/check`, { method: "POST", body: JSON.stringify({ manual }) });
  if (!res.ok && res.status < 500) return { error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`POST check failed with ${res.status}`);
  return (await res.json()) as DomainSetupRow;
}

/** TEN-02: "Send to IT". */
export async function sendDomainSteps(domainId: string, email: string): Promise<string | null> {
  return act(`/platform/domains/${domainId}/send`, "POST", { email });
}

/** REL-06: a release's notes, emailed to the agency's project lead. */
export async function sendReleaseNotes(version: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { tenantId: field(form, "tenantId"), email: field(form, "email").toLowerCase() };
  return (await submit(prev, form, { path: `/platform/releases/${version}/send`, method: "POST", body })).state;
}

/** TEN-07: the agency's first Owner, who gets an email to set a password. */
export async function inviteOwner(tenantId: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { name: field(form, "name"), email: field(form, "email").toLowerCase() };
  return (await submit(prev, form, { path: `/platform/tenants/${tenantId}/owner`, method: "POST", body })).state;
}

/** TEN-06: the agency's name and contract plan. */
export async function editTenant(tenantId: string, prev: FormState, form: FormData): Promise<FormState> {
  const plan = field(form, "plan");
  const body = { name: field(form, "name"), plan: plan || null };
  return (await submit(prev, form, { path: `/platform/tenants/${tenantId}`, method: "PATCH", body })).state;
}

/** TEN-08: one add-on on or off, at once. */
export async function setFlag(tenantId: string, flag: TenantFlag, prev: FormState, form: FormData): Promise<FormState> {
  const body = { flags: { [flag]: form.get("on") === "true" } };
  return (await submit(prev, form, { path: `/platform/tenants/${tenantId}`, method: "PATCH", body })).state;
}

/** TEN-11: a backup restore test, logged in the operator's name. */
export async function logRestoreTest(prev: FormState, form: FormData): Promise<FormState> {
  const body = { testedOn: field(form, "testedOn"), passed: field(form, "result") === "passed", note: field(form, "note") };
  return (await submit(prev, form, { path: "/platform/restore-tests", method: "POST", body })).state;
}

/** TEN-07: the agency goes live. The API refuses until it has a staff app address and an Owner. */
export async function goLive(tenantId: string): Promise<string | null> {
  return act(`/platform/tenants/${tenantId}`, "PATCH", { status: "active" });
}

/** MKT-07: someone wrote back to an agency that asked for a walkthrough. */
export async function markWalkthroughAnswered(id: string): Promise<string | null> {
  return act(`/platform/walkthroughs/${id}/answered`);
}

export async function makePrimary(domainId: string): Promise<string | null> {
  return act(`/platform/domains/${domainId}/primary`);
}

export async function removeDomain(domainId: string): Promise<string | null> {
  return act(`/platform/domains/${domainId}`, "DELETE");
}

/** TEN-06, TEN-10: a suspension, a resume or support access, waiting for a second operator. */
export async function askFor(prev: FormState, form: FormData): Promise<FormState> {
  const kind = field(form, "kind") as OperatorRequestKind;
  const body = {
    tenantId: field(form, "tenantId"),
    kind,
    reason: field(form, "reason"),
    ...(kind === "break_glass" ? { ticket: field(form, "ticket") || null, access: field(form, "access"), hours: Number(field(form, "hours")) } : {}),
  };
  return (await submit(prev, form, { path: "/platform/requests", method: "POST", body })).state;
}

export async function approve(requestId: string): Promise<string | null> {
  return act(`/platform/requests/${requestId}/approve`);
}

export async function decline(requestId: string): Promise<string | null> {
  return act(`/platform/requests/${requestId}/decline`);
}

/** TEN-10: the operator who asked takes back a request nobody has answered. */
export async function withdraw(requestId: string): Promise<string | null> {
  return act(`/platform/requests/${requestId}/withdraw`);
}

/** TEN-10: a one-time link into the agency's staff app, for the operator who holds the running grant. */
export async function openAgency(requestId: string): Promise<{ url: string } | { error: string }> {
  const res = await api(`/platform/requests/${requestId}/open`, { method: "POST" });
  if (res.ok) return { url: ((await res.json()) as SupportLink).url };
  if ([400, 403, 404].includes(res.status)) return { error: ((await res.json()) as ApiError).error.message };
  throw new Error(`POST /platform/requests/:id/open failed with ${res.status}`);
}

export async function endAccess(requestId: string): Promise<string | null> {
  return act(`/platform/requests/${requestId}/end`);
}
