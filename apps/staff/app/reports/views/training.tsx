import Link from "next/link";
import { Badge, Breadcrumb, Card, CardBody, EmptyState, Heading, Progress, Table } from "@wizeworks/silicaui-react";
import type { TrainingReport } from "@tendline/contracts";
import { CircleCheck, GraduationCap } from "@tendline/ui/icons";
import { percent, reportHref } from "@/lib/reports";
import { getWords } from "@/lib/lang";
import { ReportHeader } from "../report-header";

/** LMS-02: each course's open assignments by how far people are, and the people behind each number. */
export async function TrainingView({ r, query }: { r: TrainingReport; query: Record<string, string> }) {
  const { t, terms, f } = await getWords();
  const w = t.office.reports.training;
  const assigned = r.rows.reduce((s, x) => s + x.assigned, 0);
  const finished = r.rows.reduce((s, x) => s + x.finished, 0);
  return (
    <>
      <ReportHeader
        name="training"
        about={
          assigned
            ? w.about(assigned, r.rows.length, finished)
            : undefined
        }
        exportQuery={query}
      />

      {r.course && (
        <Breadcrumb>
          <li><Link href={reportHref("training")}>{w.all}</Link></li>
          <li><span aria-current="page">{r.course.title}</span></li>
        </Breadcrumb>
      )}

      {r.rows.length ? (
        <Card className="@container">
          <Table size="sm" stack="lg">
            <thead>
              <tr>
                <th scope="col">{w.course}</th>
                <th scope="col" className="text-end">{w.givenTo}</th>
                <th scope="col" className="text-end">{w.finished}</th>
                <th scope="col" className="text-end">{w.started}</th>
                <th scope="col" className="text-end">{w.notStarted}</th>
              </tr>
            </thead>
            <tbody>
              {r.rows.map((x) => (
                <tr key={x.course.id} aria-current={x.course.id === r.course?.id ? "true" : undefined} className={`row-link-host ${x.course.id === r.course?.id ? "bg-base-200" : ""}`}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={reportHref("training", { course: x.course.id })} className="link link-hover font-semibold row-link">{x.course.title}</Link>
                      <span className="text-sm text-secondary">{w.lessons(x.lessons)}</span>
                    </span>
                  </th>
                  <td data-label={w.givenTo} className="text-end tabular-nums">
                    {w.people(x.assigned)}
                    {x.staff > 0 && <span className="text-secondary">{w.staff(x.staff)}</span>}
                  </td>
                  <td data-label={w.finished} className="text-end tabular-nums">{percent(x.finished, x.assigned)}</td>
                  <td data-label={w.started} className="text-end tabular-nums">{x.started}</td>
                  <td data-label={w.notStarted} className={`text-end tabular-nums ${x.notStarted ? "font-semibold" : ""}`}>{x.notStarted}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<GraduationCap aria-hidden />}
              title={w.emptyTitle}
              description={w.emptyText}
            />
          </CardBody>
        </Card>
      )}
      <p className="-mt-2 text-sm text-secondary">{w.note}</p>

      {r.course && (
        <Card className="@container">
          <CardBody className="pb-0">
            <Heading level={3} size={5}>{r.course.title} ({r.people.length})</Heading>
          </CardBody>
          <Table size="sm" stack="lg">
            <thead>
              <tr>
                <th scope="col">{w.person}</th>
                <th scope="col">{w.progress}</th>
                <th scope="col">{w.lastLesson}</th>
                <th scope="col">{w.given}</th>
              </tr>
            </thead>
            <tbody>
              {r.people.map((p) => (
                <tr key={p.enrollmentId}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      {p.person.kind === "staff" ? (
                        <>
                          <Link href={`/staff/${p.person.id}`} className="link link-hover font-semibold">{p.person.name}</Link>
                          <span className="text-sm text-secondary">{p.person.title ?? w.staffTitle}</span>
                        </>
                      ) : (
                        <>
                          <span className="font-semibold">{p.person.name}</span>
                          <span className="text-sm text-secondary">
                            {terms.contactRelationship[p.person.relationship]} ·{" "}
                            <Link href={`/clients/${p.person.clientId}`} className="link link-hover">{p.person.client}</Link>
                          </span>
                        </>
                      )}
                    </span>
                  </th>
                  <td data-label={w.progress}>
                    {p.completedOn ? (
                      <Badge color="success" variant="soft">
                        <CircleCheck aria-hidden />
                        {w.finishedOn(f.dateShort(p.completedOn))}
                      </Badge>
                    ) : (
                      <span className="flex min-w-32 max-w-48 flex-col gap-1.5">
                        <span className="text-sm tabular-nums">{w.done(p.done, r.course!.lessons)}</span>
                        <Progress color="primary" size="sm" value={p.done} max={r.course!.lessons} aria-label={w.done(p.done, r.course!.lessons)} />
                      </span>
                    )}
                  </td>
                  <td data-label={w.lastLesson} className="tabular-nums">{p.lastDoneOn ? f.dateShort(p.lastDoneOn) : "–"}</td>
                  <td data-label={w.given} className="tabular-nums">{f.dateShort(p.assignedOn)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  );
}
