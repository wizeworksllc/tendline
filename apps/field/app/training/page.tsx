import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { listSort, MY_TRAINING_FILTERS, sortRows, type MyTrainingFilter, type PortalCourse } from "@tendline/contracts";
import { portalWords } from "@tendline/i18n";
import { CourseCard } from "@tendline/ui/course-parts";
import { GraduationCap } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { NoneFound } from "@/components/none-found";
import { getWords } from "@/lib/lang";
import { getMyTraining } from "./data";

export async function generateMetadata() {
  return { title: (await getWords()).t.training.title };
}

const isIn = (c: PortalCourse, status: MyTrainingFilter) => status === "all" || (status === "done") === (c.completedOn !== null);

const SORTS = ["name", "given", "state"] as const; // slop-ok: the columns of this one table
/** The courses still to do first. */
const START = "state";

/**
 * LMS-02: the courses the office gave this consultant. One course opens straight away.
 * D-131, D-159, the index page standard: the search bar with one filter, Which courses (all, to do or finished, kept as `?status=`), then
 * the courses. Cards, not a table: each course is its own thing, with its progress, as in the portal.
 */
export default async function TrainingPage({ searchParams }: { searchParams: Promise<{ status?: string; sort?: string }> }) {
  const [training, { lang, t, f }, raw] = await Promise.all([getMyTraining(), getWords(), searchParams]);
  if (training.items.length === 1) redirect(`/training/${training.items[0]!.enrollmentId}`);
  const portal = portalWords(lang);
  const w = t.training;
  const status = MY_TRAINING_FILTERS.find((x) => x === raw.status) ?? "all";
  const name = (c: PortalCourse) => c.title[lang] ?? c.title.en;
  const columns: SortColumn<(typeof SORTS)[number]>[] = [
    { key: "name", label: w.course, holds: "text" },
    { key: "given", label: w.given, holds: "date" },
    { key: "state", label: w.status, holds: "status" },
  ];
  const shown = sortRows(training.items.filter((c) => isIn(c, status)), listSort(raw.sort, SORTS, START), { name, given: (c) => c.assignedOn, state: (c) => (c.completedOn ? 1 : 0) });
  return (
    <ListSearch>
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        {training.items.length ? (
          <>
            <PageLede>{w.lede}</PageLede>
            <IndexList
              cards
              toolbar={
                <IndexFilters
                  find="findCourse"
                  sorts={{ columns, start: START }}
                  filters={[
                    {
                      key: "status",
                      label: w.shown,
                      icon: "status",
                      start: "all",
                      options: MY_TRAINING_FILTERS.map((x) => ({ value: x, label: w.filter[x], count: training.items.filter((c) => isIn(c, x)).length })),
                    },
                  ]}
                />
              }
            >
              <ListRows
                rows={shown.map((c) => ({ id: c.enrollmentId, text: name(c) }))}
                empty={shown.length || status === "all" ? <NoneFound title={t.index.noMatch} text={t.index.noMatchText} /> : <NoneFound icon={<GraduationCap aria-hidden />} title={w.noneIn[status]} text={w.noneInText[status]} />}
              >
                <div className="grid gap-page md:grid-cols-2 xl:grid-cols-3">
                  {shown.map((c) => (
                    <RowShown key={c.enrollmentId} id={c.enrollmentId}>
                      <CourseCard course={c} lang={lang} t={portal} day={f.shortDay} courseBase="/training" linkAs={Link} />
                    </RowShown>
                  ))}
                </div>
              </ListRows>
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
    </ListSearch>
  );
}
