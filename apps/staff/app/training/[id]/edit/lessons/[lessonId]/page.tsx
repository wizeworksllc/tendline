import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getWords } from "@/lib/lang";
import { Lesson } from "../../../../builder";
import { getDraft } from "../../../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.visits.training.lessonTitle };
}

/** LMS-05 to LMS-07: one lesson being written. */
export default async function EditLessonPage({ params }: { params: Promise<{ id: string; lessonId: string }> }) {
  const { id, lessonId } = await params;
  const course = await getDraft(id);
  if (!course) notFound();
  // Taken out by someone else, or the course was put away: the course says so.
  if (course.status === "retired" || !course.lessons.some((l) => l.id === lessonId)) redirect(`/training/${id}/edit`);
  return <Lesson course={course} lessonId={lessonId} />;
}
