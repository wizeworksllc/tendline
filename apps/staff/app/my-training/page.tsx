import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { portalWords } from "@tendline/i18n";
import { CourseCard } from "@tendline/ui/course-parts";
import { GraduationCap } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { formatDay } from "@/lib/format";
import { getMyTraining } from "./data";

export const metadata: Metadata = { title: "My training" };

/** LMS-02: the courses the office gave this person. One course opens straight away; more are listed, unfinished first. */
export default async function MyTrainingPage() {
  const training = await getMyTraining();
  if (training.items.length === 1) redirect(`/my-training/${training.items[0]!.enrollmentId}`);
  const t = portalWords("en");
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="My training" description="Courses the office gave you. Each lesson is short: watch it or read it, then answer a few questions." />
      {training.items.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {training.items.map((c) => (
            <CourseCard key={c.enrollmentId} course={c} lang="en" t={t} day={formatDay} courseBase="/my-training" linkAs={Link} />
          ))}
        </div>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<GraduationCap aria-hidden />} title="No courses for you" description="When the office gives you a course, it shows here and we email you." />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
