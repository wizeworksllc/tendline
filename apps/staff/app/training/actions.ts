"use server";

import { revalidatePath } from "next/cache";
import type { ApiError, AssignCourseInput } from "@tendline/contracts";
import { api } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const BASE = "/training";

/** LMS-02: give the course to a portal contact or a staff member ("contact:<id>" or "staff:<id>"). The API emails them. */
export async function assignCourse(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const [kind, who = ""] = String(form.get("person") ?? "").split(":");
  const body: AssignCourseInput = kind === "staff" ? { staffId: who } : { contactId: who };
  return (await submit(prev, form, { path: `/courses/${encodeURIComponent(id)}/enrollments`, method: "POST", body, refresh: BASE })).state;
}

/** Take the course back. It leaves their training list; what they finished stays on record. */
export async function endAssignment(id: string, enrollmentId: string): Promise<string | null> {
  const res = await api(`/courses/${encodeURIComponent(id)}/enrollments/${encodeURIComponent(enrollmentId)}/end`, { method: "POST" });
  if (res.status === 400) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`POST /courses/:id/enrollments/:eid/end failed with ${res.status}`);
  revalidatePath(BASE, "layout");
  return null;
}
