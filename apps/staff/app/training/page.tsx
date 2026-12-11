import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { GraduationCap } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { rights } from "@/lib/rights";
import { listCourses } from "./data";

export const metadata: Metadata = { title: "Training" };

/** LMS-01, LMS-02: the agency's courses for families and facilities, and how many people have each. */
export default async function TrainingPage() {
  const [{ items }, can] = await Promise.all([listCourses(), rights()]);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Training"
        description={`Short video courses, taken lesson by lesson. ${can.training ? "Give one to a contact who uses the family portal, or the office gives one to staff. " : ""}Families take it in the portal, in English or Spanish; staff take it here, under My training.`}
      />
      <Card className="@container">
        {items.length ? (
          <Table hover stack="md">
            <caption className="sr-only">Training courses</caption>
            <thead>
              <tr>
                <th scope="col">Course</th>
                <th scope="col" className="text-end">Lessons</th>
                <th scope="col" className="text-end">Length</th>
                <th scope="col" className="text-end">Assigned</th>
                <th scope="col" className="text-end">Finished</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={`/training/${c.id}`} className="link link-hover font-semibold">
                        {c.title.en}
                      </Link>
                      {c.summary && <span className="text-sm text-secondary">{c.summary.en}</span>}
                    </span>
                  </th>
                  <td data-label="Lessons" className="text-end tabular-nums">{c.lessons}</td>
                  <td data-label="Length" className="text-end tabular-nums">{c.minutes} min</td>
                  <td data-label="Assigned" className="text-end tabular-nums">{c.assigned}</td>
                  <td data-label="Finished" className="text-end tabular-nums">{c.assigned ? `${c.finished} of ${c.assigned}` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <EmptyState
              icon={<GraduationCap aria-hidden />}
              title="No courses yet"
              description="A course is a folder of short videos or PDFs, with a few questions after each. Once it is loaded for this agency, it shows here."
            />
          </CardBody>
        )}
      </Card>
    </div>
  );
}
