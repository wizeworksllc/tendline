import type { Metadata } from "next";
import { EmptyState } from "@wizeworks/silicaui-react";
import { COURSE_VIEWS, STAFF_ROLES, type StaffRole } from "@tendline/contracts";
import { consoleWords, terms } from "@tendline/i18n";
import { GraduationCap } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { currentOperator } from "@/lib/api";
import { clock } from "@/lib/format";
import { Courses, NewCourseButton } from "./builder";
import { listCourses } from "./data";

const t = consoleWords.training;

export const metadata: Metadata = { title: t.title };

function forWhom(roles: StaffRole[]): string {
  if (!roles.length) return t.agencyDecides;
  return roles.length === STAFF_ROLES.length ? t.everyone : roles.map((r) => terms("en").staffRole[r]).join(", ");
}

function agenciesLine(has: number, total: number): string {
  if (!has) return t.noAgency;
  return has === total ? t.all(total) : t.some(has, total);
}

/** LMS-10, LMS-11: the courses Tendline makes once and sends to agencies, with counts only (OTrnConList). */
export default async function TrainingPage({ searchParams }: { searchParams: Promise<{ view?: string; sort?: string }> }) {
  const [{ items, agencies }, me, { view, sort }, c] = await Promise.all([listCourses(), currentOperator(), searchParams, clock()]);
  const isAdmin = me?.roles.includes("platform_admin") ?? false;
  const add = isAdmin && <NewCourseButton courses={items.filter((x) => x.status !== "retired").map((x) => ({ id: x.id, title: x.title }))} />;
  return (
    <div className="flex flex-col gap-page">
      <PageHeader title={t.title} description={t.lede} actions={items.length > 0 && add} />
      <Courses
        rows={items.map((x) => ({
          ...x,
          finished: x.assigned ? t.some(x.finished, x.assigned) : null,
          share: x.assigned ? x.finished / x.assigned : null,
          changed: x.changedAt,
          changedOn: c.day(x.changedAt),
          changedBy: x.changedBy ?? "",
          more: [forWhom(x.staffRoles), agenciesLine(x.agencies, agencies)],
        }))}
        view={COURSE_VIEWS.find((v) => v === view) ?? "all"}
        sort={sort}
        edits={isAdmin}
        none={<EmptyState icon={<GraduationCap aria-hidden />} title={t.none} description={isAdmin ? t.noneText : t.noneRead} actions={add} />}
      />
      {items.length > 0 && <p className="text-secondary">{t.counts}</p>}
    </div>
  );
}
