"use server";

// CLIENT-01, CLIENT-05, CLIENT-07: changes to a client's team, contacts and documents.
import { revalidatePath } from "next/cache";
import { CONTACT_METHODS, type ApiError, type ContactInput, type DiagnosisInput, type Impact, type ImpactLine } from "@tendline/contracts";
import { api } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { acknowledged, submit } from "@/lib/submit";

const base = (clientId: string) => `/clients/${encodeURIComponent(clientId)}`;
const page = (clientId: string) => `/individuals/${encodeURIComponent(clientId)}`;
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

export interface ImpactResult {
  lines: ImpactLine[] | null;
  error: string | null;
}

async function impact(path: string): Promise<ImpactResult> {
  const res = await api(path);
  if (res.status === 400 || res.status === 404) return { lines: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`GET ${path.replace(/[0-9a-f-]{36}/g, ":id")} failed with ${res.status}`);
  return { lines: ((await res.json()) as Impact).lines, error: null };
}

/** Sends a change with no form; returns why it was refused, or null. */
async function act(path: string, clientId: string, method: "POST" | "DELETE" = "POST"): Promise<string | null> {
  const res = await api(path, { method });
  if (res.status === 400 || res.status === 404) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`${method} ${path.replace(/[0-9a-f-]{36}/g, ":id")} failed with ${res.status}`);
  revalidatePath(page(clientId), "layout");
  return null;
}

export async function addTeamMember(clientId: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { staffId: text(form, "staffId"), role: text(form, "role"), note: text(form, "note"), acknowledge: acknowledged(form) };
  return (await submit(prev, form, { path: `${base(clientId)}/team`, method: "POST", body, refresh: page(clientId) })).state;
}

export async function teamImpact(clientId: string, memberId: string): Promise<ImpactResult> {
  return impact(`${base(clientId)}/team/${encodeURIComponent(memberId)}/impact`);
}

export async function endTeamMember(clientId: string, memberId: string): Promise<string | null> {
  return act(`${base(clientId)}/team/${encodeURIComponent(memberId)}/end`, clientId);
}

function contactBody(form: FormData): ContactInput {
  return {
    name: text(form, "name"),
    relationship: text(form, "relationship") as ContactInput["relationship"],
    detail: text(form, "detail"),
    phone: text(form, "phone") || null,
    email: text(form, "email") || null,
    language: text(form, "language") as ContactInput["language"],
    contactBy: form.getAll("contactBy").map(String).filter((m): m is ContactInput["contactBy"][number] => (CONTACT_METHODS as readonly string[]).includes(m)),
    releaseExpiresOn: text(form, "releaseExpiresOn") || null,
    houseManager: text(form, "relationship") === "facility" && form.get("houseManager") === "yes",
  };
}

/** Adds a contact, or changes one when an ID is given. */
export async function saveContact(clientId: string, contactId: string | null, prev: FormState, form: FormData): Promise<FormState> {
  const path = contactId ? `${base(clientId)}/contacts/${encodeURIComponent(contactId)}` : `${base(clientId)}/contacts`;
  return (await submit(prev, form, { path, method: contactId ? "PUT" : "POST", body: contactBody(form), refresh: page(clientId) })).state;
}

export async function contactImpact(clientId: string, contactId: string): Promise<ImpactResult> {
  return impact(`${base(clientId)}/contacts/${encodeURIComponent(contactId)}/impact`);
}

export async function archiveContact(clientId: string, contactId: string): Promise<string | null> {
  return act(`${base(clientId)}/contacts/${encodeURIComponent(contactId)}/archive`, clientId);
}

/** CLIENT-09: adds a diagnosis, or changes one when an ID is given. */
export async function saveDiagnosis(clientId: string, diagnosisId: string | null, prev: FormState, form: FormData): Promise<FormState> {
  const list = `${base(clientId)}/diagnoses`;
  const body: DiagnosisInput = { name: text(form, "name"), code: text(form, "code") || null, diagnosedOn: text(form, "diagnosedOn") || null };
  return (await submit(prev, form, { path: diagnosisId ? `${list}/${encodeURIComponent(diagnosisId)}` : list, method: diagnosisId ? "PUT" : "POST", body, refresh: page(clientId) })).state;
}

export async function archiveDiagnosis(clientId: string, diagnosisId: string): Promise<string | null> {
  return act(`${base(clientId)}/diagnoses/${encodeURIComponent(diagnosisId)}/archive`, clientId);
}

/** PORTAL-01: lets a contact into the family portal. They get an email that names no client. */
export async function invitePortal(clientId: string, contactId: string): Promise<string | null> {
  return act(`${base(clientId)}/contacts/${encodeURIComponent(contactId)}/portal`, clientId);
}

/** PORTAL-01: ends a contact's portal access now. */
export async function endPortal(clientId: string, contactId: string): Promise<string | null> {
  return act(`${base(clientId)}/contacts/${encodeURIComponent(contactId)}/portal`, clientId, "DELETE");
}

const doc = (documentId: string) => `/documents/${encodeURIComponent(documentId)}`;

/** Renames a document or changes its kind. The file itself never changes. */
export async function saveDocument(clientId: string, documentId: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { title: text(form, "title"), kind: text(form, "kind") };
  return (await submit(prev, form, { path: doc(documentId), method: "PATCH", body, refresh: page(clientId) })).state;
}

/** Shares a document with the family, or stops sharing it. The form's "on" field is the new value. */
export async function shareDocument(clientId: string, documentId: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { familyCanSee: text(form, "on") === "true" };
  return (await submit(prev, form, { path: doc(documentId), method: "PATCH", body, refresh: page(clientId) })).state;
}

export async function documentImpact(documentId: string): Promise<ImpactResult> {
  return impact(`${doc(documentId)}/impact`);
}

export async function archiveDocument(clientId: string, documentId: string): Promise<string | null> {
  return act(`${doc(documentId)}/archive`, clientId);
}
