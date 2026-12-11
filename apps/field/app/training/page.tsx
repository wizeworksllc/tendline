import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { portalWords } from "@tendline/i18n";
import { CourseCard } from "@tendline/ui/course-parts";
import { GraduationCap } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { getMyTraining } from "./data";

export async function generateMetadata() {
  return { title: (await getWords()).t.training.title };
}

/** LMS-02: the courses the office gave this consultant. One course opens straight away. */
export default async function TrainingPage() {
  const [training, { lang, t, f }] = await Promise.all([getMyTraining(), getWords()]);
  if (training.items.length === 1) redirect(`/training/${training.items[0]!.enrollmentId}`);
  const portal = portalWords(lang);
  return (
    <>
      <AppBar start={<BackLink href="/me" label={t.training.backToMe} />} title={t.training.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        {training.items.length ? (
          <>
            <p className="max-w-prose text-sm text-base-content/70 md:text-base">{t.training.lede}</p>
            <div className="grid gap-4 md:grid-cols-2 md:gap-5 xl:grid-cols-3">
              {training.items.map((c) => (
                <CourseCard key={c.enrollmentId} course={c} lang={lang} t={portal} day={f.shortDay} courseBase="/training" linkAs={Link} />
              ))}
            </div>
          </>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<GraduationCap aria-hidden />} title={t.training.noCourses} description={t.training.noCoursesText} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
