import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { MY_TRAINING_FILTERS, type MyTrainingFilter, type PortalCourse } from "@tendline/contracts";
import { portalWords } from "@tendline/i18n";
import { CourseCard } from "@tendline/ui/course-parts";
import { GraduationCap } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { IndexFilters } from "@/components/index-filters";
import { getWords } from "@/lib/lang";
import { getMyTraining } from "./data";
import { IndexList } from "@/components/index-parts";

export async function generateMetadata() {
  return { title: (await getWords()).t.training.title };
}

const isIn = (c: PortalCourse, status: MyTrainingFilter) => status === "all" || (status === "done") === (c.completedOn !== null);

/**
 * LMS-02: the courses the office gave this consultant. One course opens straight away.
 * D-131, the index page standard: one filter, Which courses (all, to do or finished, kept as `?status=`), then
 * the courses. Cards, not a table: each course is its own thing, with its progress, as in the portal.
 */
export default async function TrainingPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [training, { lang, t, f }, raw] = await Promise.all([getMyTraining(), getWords(), searchParams]);
  if (training.items.length === 1) redirect(`/training/${training.items[0]!.enrollmentId}`);
  const portal = portalWords(lang);
  const w = t.training;
  const status = MY_TRAINING_FILTERS.find((x) => x === raw.status) ?? "all";
  const shown = training.items.filter((c) => isIn(c, status));
  return (
    <>
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        {training.items.length ? (
          <>
            <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>
            <IndexList cards={true}
              toolbar={
                <IndexFilters
                  path="/training"
                  title={w.title}
                  filters={[
                    {
                      key: "status",
                      label: w.shown,
                      place: "row",
                      start: "all",
                      options: MY_TRAINING_FILTERS.map((x) => ({ value: x, label: w.filter[x], count: training.items.filter((c) => isIn(c, x)).length })),
                    },
                  ]}
                />
              }
            >
              {shown.length ? (
                <div className="grid gap-page md:grid-cols-2 xl:grid-cols-3">
                  {shown.map((c) => (
                    <CourseCard key={c.enrollmentId} course={c} lang={lang} t={portal} day={f.shortDay} courseBase="/training" linkAs={Link} />
                  ))}
                </div>
              ) : (
                status !== "all" && (
                  <Card>
                    <CardBody>
                      <EmptyState icon={<GraduationCap aria-hidden />} title={w.noneIn[status]} description={w.noneInText[status]} />
                    </CardBody>
                  </Card>
                )
              )}
            </IndexList>
          </>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<GraduationCap aria-hidden />} title={w.noCourses} description={w.noCoursesText} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
