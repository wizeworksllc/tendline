import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { localize } from "@tendline/i18n";
import { GraduationCap } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { listCourses } from "./data";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.training.title };
}

/** LMS-01, LMS-02: the agency's courses for families and facilities, and how many people have each. */
export default async function TrainingPage() {
  const [{ items }, can, { lang, t: words, f }] = await Promise.all([listCourses(), rights(), getWords()]);
  const t = words.visits.training;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t.title}
        description={t.lede(can.training)}
      />
      <Card className="@container">
        {items.length ? (
          <Table hover stack="md">
            <caption className="sr-only">{t.caption}</caption>
            <thead>
              <tr>
                <th scope="col">{t.course}</th>
                <th scope="col" className="text-end">{t.lessons}</th>
                <th scope="col" className="text-end">{t.length}</th>
                <th scope="col" className="text-end">{t.assigned}</th>
                <th scope="col" className="text-end">{t.finished}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id} className="row-link-host">
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={`/training/${c.id}`} className="link link-hover font-semibold row-link">
                        {localize(c.title, lang)}
                      </Link>
                      {c.summary && <span className="text-sm text-secondary">{localize(c.summary, lang)}</span>}
                    </span>
                  </th>
                  <td data-label={t.lessons} className="text-end tabular-nums">{c.lessons}</td>
                  <td data-label={t.length} className="text-end tabular-nums">{f.duration(c.minutes)}</td>
                  <td data-label={t.assigned} className="text-end tabular-nums">{c.assigned}</td>
                  <td data-label={t.finished} className="text-end tabular-nums">{c.assigned ? t.of(c.finished, c.assigned) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <EmptyState
              icon={<GraduationCap aria-hidden />}
              title={t.noCourses}
              description={t.noCoursesText}
            />
          </CardBody>
        )}
      </Card>
    </div>
  );
}
