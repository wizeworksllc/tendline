"use client";

import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";

/** CONTENT-10, D-131: for the office, which questions show, as the list's one filter. It starts on Waiting. */
export function QuestionFilters({ views }: { views: { value: string; label: string; count: number }[] }) {
  const w = useWords().t.work.questions;
  return <IndexFilters path="/library/questions" title={w.filtersTitle} filters={[{ key: "view", label: w.shown, place: "row", start: "open", options: views }]} />;
}
