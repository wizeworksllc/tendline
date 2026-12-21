import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWords } from "@/lib/lang";
import { Build } from "../../builder";
import { getDraft } from "../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.visits.training.courseTitle };
}

/** LMS-05: the course builder. A Tendline course, or one that is not there, has none. */
export default async function EditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const course = await getDraft((await params).id);
  if (!course) notFound();
  return <Build course={course} />;
}
