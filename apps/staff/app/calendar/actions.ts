"use server";

// CONTENT-09: the office adds, changes and removes company calendar events.
import { revalidatePath } from "next/cache";
import type { ApiError } from "@tendline/contracts";
import { api } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const event = (id: string) => `/calendar/events/${encodeURIComponent(id)}`;

export async function saveEvent(eventId: string | null, prev: FormState, form: FormData): Promise<FormState> {
  const body = {
    title: text(form, "title"),
    titleEs: text(form, "titleEs") || null,
    place: text(form, "place") || null,
    placeEs: text(form, "placeEs") || null,
    day: text(form, "day"),
    startsAt: text(form, "startsAt") || null,
    endsAt: text(form, "endsAt") || null,
    forRoles: form.getAll("forRoles").map(String),
  };
  const req = eventId ? { path: event(eventId), method: "PUT" } : { path: "/calendar/events", method: "POST" };
  return (await submit(prev, form, { ...req, body, refresh: "/calendar" })).state;
}

/** Takes an event off the calendar; returns why it was refused, or null. */
export async function removeEvent(eventId: string): Promise<string | null> {
  const res = await api(`${event(eventId)}/archive`, { method: "POST" });
  if (res.status === 400 || res.status === 404) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`POST /calendar/events/:id/archive failed with ${res.status}`);
  revalidatePath("/calendar");
  return null;
}
