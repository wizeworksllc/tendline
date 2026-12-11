import Link from "next/link";
import type { PortalCourse } from "@tendline/contracts";
import type { Lang, PortalWords } from "@tendline/i18n";
import { CourseCard as SharedCard } from "@tendline/ui/course-parts";
import { longDay } from "@/lib/format";

/** PORTAL-04: one assigned course as a card that opens it at the next lesson. */
export function CourseCard({ course, lang, t, today, showClient }: { course: PortalCourse; lang: Lang; t: PortalWords; today: string; showClient: boolean }) {
  return (
    <SharedCard
      course={course}
      lang={lang}
      t={t}
      day={(iso) => longDay(iso, lang, today)}
      courseBase="/training"
      linkAs={Link}
      client={showClient ? (course.client?.name ?? null) : null}
    />
  );
}
