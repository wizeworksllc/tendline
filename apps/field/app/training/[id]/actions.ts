"use server";
import type { PortalLessonResult } from "@tendline/contracts";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

/** LMS-02: sends a lesson's answers. The API's result, or its message when it refuses. */
export async function finishLesson(enrollmentId: string, lessonId: string, answers: number[]): Promise<PortalLessonResult | { error: string }> {
  const res = await api(`/me/training/${encodeURIComponent(enrollmentId)}/lessons/${encodeURIComponent(lessonId)}/done`, {
    method: "POST",
    body: JSON.stringify({ answers }),
  });
  if (res.ok) return (await res.json()) as PortalLessonResult;
  const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  return { error: body?.error?.message ?? (await getWords()).t.training.notSaved };
}
