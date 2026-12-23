import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { portalWords } from "@tendline/i18n";
import { CourseCard } from "@tendline/ui/course-parts";
import { GraduationCap } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { getWords } from "@/lib/lang";
import { getMyTraining } from "./data";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.myTraining.title };
}

/** LMS-02: the courses the office gave this person. One course opens straight away; more are listed, unfinished first. */
export default async function MyTrainingPage() {
  const training = await getMyTraining();
  if (training.items.length === 1) redirect(`/my-training/${training.items[0]!.enrollmentId}`);
  const { lang, t: words, f } = await getWords();
  const t = words.visits.myTraining;
  const portal = portalWords(lang);
  return (
    <div className="flex flex-col gap-page">
      <PageHeader title={t.title} description={t.lede} />
      {training.items.length ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {training.items.map((c) => (
            <CourseCard key={c.enrollmentId} course={c} lang={lang} t={portal} day={f.date} courseBase="/my-training" linkAs={Link} />
          ))}
        </div>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<GraduationCap aria-hidden />} title={t.none} description={t.noneText} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
