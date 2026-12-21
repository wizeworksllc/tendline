import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { consoleWords } from "@tendline/i18n";
import { Preview } from "../../builder";
import { getPreview } from "../../data";

export const metadata: Metadata = { title: consoleWords.training.preview };

/** LMS-08: the course as the people who take it see it. The draft for someone who builds it, else what is live. */
export default async function PreviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lesson?: string; show?: string }> }) {
  const [{ id }, { lesson, show }] = await Promise.all([params, searchParams]);
  const course = await getPreview(id);
  if (!course) notFound();
  return <Preview course={course} shown={show === "es" ? "es" : "en"} lessonId={lesson} closeHref={course.draft ? `/training/${id}/edit` : `/training/${id}`} />;
}
