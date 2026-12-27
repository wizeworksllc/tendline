// Questions to the office (CONTENT-10): a staff member asks, Owner or
// Operations answer, and an answer can become a library guide.
import type { LocalTime } from "./index.ts";

/** Mine: the reader's own questions. Open, answered and all: everyone's, for Owner and Operations. */
export const QUESTION_VIEWS = ["all", "mine", "open", "answered"] as const;
export type QuestionView = (typeof QUESTION_VIEWS)[number];
/** D-159: what the questions can be sorted by. Waiting ones start with the longest wait, the others with the newest. */
export const QUESTION_SORTS = ["asked", "question", "who", "state"] as const;
export type QuestionSort = (typeof QUESTION_SORTS)[number];
export const questionSortStart = (view: QuestionView): string => (view === "open" ? "asked" : "-asked");
/** A question's words fit a text block; an answer fits one too, so it can become a guide as it is. */
export const QUESTION_MAX = { question: 2000, answer: 4000 } as const;

/** One question, as the reader may see it. */
export interface OfficeQuestion {
  id: string;
  question: string;
  askedAt: LocalTime;
  /** Who asked: the office sees the name; the asker sees themself. */
  askedBy: { id: string; name: string };
  answer: string;
  answeredAt: LocalTime | null;
  answeredBy: string | null;
  /** The library guide made from the answer, once there is one. */
  guideId: string | null;
  can: { answer: boolean; guide: boolean };
}

export interface QuestionList {
  items: OfficeQuestion[];
  /** Open and answered count every question for the office; mine counts the reader's own. */
  counts: Record<QuestionView, number>;
  /** The page shown; 1 when none was asked for. */
  page: number;
  /** False for anyone but Owner and Operations: they see only Mine. */
  office: boolean;
}

/** POST /api/v1/questions */
export interface QuestionInput {
  question: string;
}

/** POST /api/v1/questions/{id}/answer */
export interface AnswerInput {
  answer: string;
}
