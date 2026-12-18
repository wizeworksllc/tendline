import { cache } from "react";
import type { OfficeQuestion, QuestionList } from "@tendline/contracts";
import { api } from "@/lib/api";

/** CONTENT-10: the consultant's own questions to the office, newest first. */
export const getMyQuestions = cache(async (): Promise<QuestionList> => {
  const res = await api("/questions?view=mine");
  if (!res.ok) throw new Error(`GET /questions failed with ${res.status}`);
  return (await res.json()) as QuestionList;
});

/** One question, or null when it is not this person's to see. */
export const getQuestion = cache(async (id: string): Promise<OfficeQuestion | null> => {
  const res = await api(`/questions/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /questions/:id failed with ${res.status}`);
  return (await res.json()) as OfficeQuestion;
});
