import type { Metadata } from "next";
import { EmptyState } from "@wizeworks/silicaui-react";
import { COURSE_VIEWS } from "@tendline/contracts";
import { GraduationCap } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { getWords } from "@/lib/lang";
import { Courses, NewCourseButton } from "./builder";
import { listCourses } from "./data";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.training.title };
}

/** LMS-01, LMS-02, LMS-05: the agency's courses for families and staff, how many people have each, and what is still to finish. */
export default async function TrainingPage({ searchParams }: { searchParams: Promise<{ view?: string; sort?: string }> }) {
  const [{ items, canBuild }, { view: asked, sort }, { t: words, f }] = await Promise.all([listCourses(), searchParams, getWords()]);
  const t = words.visits.training;
  const own = items.filter((c) => !c.byTendline && c.status !== "retired");
  const add = canBuild && <NewCourseButton courses={own.map((c) => ({ id: c.id, title: c.title }))} />;
  return (
    <div className="flex flex-col gap-page">
      <PageHeader title={t.title} description={t.lede} actions={items.length > 0 && add} />
      <Courses
        rows={items.map((c) => ({
          ...c,
          finished: c.assigned ? t.of(c.finished, c.assigned) : null,
          share: c.assigned ? c.finished / c.assigned : null,
          changed: c.changedOn,
          changedOn: f.dateShort(c.changedOn),
          changedBy: c.byTendline ? t.tendline : (c.changedBy ?? ""),
        }))}
        view={(canBuild && COURSE_VIEWS.find((v) => v === asked)) || "all"}
        sort={sort}
        builds={canBuild}
        none={<EmptyState icon={<GraduationCap aria-hidden />} title={t.noCourses} description={canBuild ? t.noCoursesBuild : t.noCoursesText} actions={add} />}
      />
    </div>
  );
}
