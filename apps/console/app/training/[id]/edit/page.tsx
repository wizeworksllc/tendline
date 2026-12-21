import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { consoleWords } from "@tendline/i18n";
import { Build } from "../../builder";
import { getCourse, getDraft } from "../../data";

export const metadata: Metadata = { title: consoleWords.training.courseTitle };

/** LMS-05, LMS-10: the course builder, for platform admins. Another operator has the course's own page. */
export default async function EditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [course, sent] = await Promise.all([getDraft(id), getCourse(id)]);
  if (!course || !sent) notFound();
  return <Build course={course} reach={sent.reach} agencies={sent.agencies.map((a) => a.tenant)} />;
}
