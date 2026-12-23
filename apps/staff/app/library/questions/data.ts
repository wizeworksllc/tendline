import { cache } from "react";
import type { OfficeQuestion, QuestionList, QuestionView } from "@tendline/contracts";
import { api } from "@/lib/api";

/** CONTENT-10: the reader's own questions, or (Owner and Operations) the waiting or answered ones. */
export async function listQuestions(view?: QuestionView, page = 1): Promise<QuestionList> {
  const res = await api(`/questions${view ? `?view=${view}&page=${page}` : ""}`);
  if (!res.ok) throw new Error(`GET /questions failed with ${res.status}`);
  return (await res.json()) as QuestionList;
}

/** One question, or null when it is not the reader's to see. */
export const getQuestion = cache(async (id: string): Promise<OfficeQuestion | null> => {
  const res = await api(`/questions/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /questions/:id failed with ${res.status}`);
  return (await res.json()) as OfficeQuestion;
});
