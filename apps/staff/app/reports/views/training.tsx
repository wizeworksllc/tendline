import Link from "next/link";
import { Badge, Breadcrumb, Card, CardBody, EmptyState, Heading, Progress, Table } from "@wizeworks/silicaui-react";
import type { TrainingReport } from "@tendline/contracts";
import { CircleCheck, GraduationCap } from "@tendline/ui/icons";
import { formatShortDay } from "@/lib/format";
import { percent, reportHref } from "@/lib/reports";
import { words } from "@/lib/words";
import { ReportHeader } from "../report-header";

/** LMS-02: each course's open assignments by how far people are, and the people behind each number. */
export function TrainingView({ r, query }: { r: TrainingReport; query: Record<string, string> }) {
  const assigned = r.rows.reduce((s, x) => s + x.assigned, 0);
  const finished = r.rows.reduce((s, x) => s + x.finished, 0);
  return (
    <>
      <ReportHeader
        name="training"
        about={
          assigned
            ? `${assigned} open ${assigned === 1 ? "assignment" : "assignments"} across ${r.rows.length} ${r.rows.length === 1 ? "course" : "courses"}; ${finished} finished. Open a course to see who is behind.`
            : undefined
        }
        exportQuery={query}
      />

      {r.course && (
        <Breadcrumb>
          <li><Link href={reportHref("training")}>All courses</Link></li>
          <li><span aria-current="page">{r.course.title}</span></li>
        </Breadcrumb>
      )}

      {r.rows.length ? (
        <Card className="@container">
          <Table stack="lg">
            <thead>
              <tr>
                <th scope="col">Course</th>
                <th scope="col" className="text-end">Given to</th>
                <th scope="col" className="text-end">Finished</th>
                <th scope="col" className="text-end">Started</th>
                <th scope="col" className="text-end">Not started</th>
              </tr>
            </thead>
            <tbody>
              {r.rows.map((x) => (
                <tr key={x.course.id} aria-current={x.course.id === r.course?.id ? "true" : undefined} className={x.course.id === r.course?.id ? "bg-base-200" : undefined}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={reportHref("training", { course: x.course.id })} className="link link-hover font-semibold">{x.course.title}</Link>
                      <span className="text-sm text-secondary">{x.lessons} {x.lessons === 1 ? "lesson" : "lessons"}</span>
                    </span>
                  </th>
                  <td data-label="Given to" className="text-end tabular-nums">
                    {x.assigned} {x.assigned === 1 ? "person" : "people"}
                    {x.staff > 0 && <span className="text-secondary"> · {x.staff} staff</span>}
                  </td>
                  <td data-label="Finished" className="text-end tabular-nums">{percent(x.finished, x.assigned)}</td>
                  <td data-label="Started" className="text-end tabular-nums">{x.started}</td>
                  <td data-label="Not started" className={`text-end tabular-nums ${x.notStarted ? "font-semibold" : ""}`}>{x.notStarted}</td>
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
              title="No course is given to anyone yet"
              description="Give a course to a family contact or a staff member from Training, and this report fills in."
            />
          </CardBody>
        </Card>
      )}
      <p className="-mt-2 text-sm text-secondary">Started means at least one lesson is done. A course taken back is left out.</p>

      {r.course && (
        <Card className="@container">
          <CardBody className="pb-0">
            <Heading level={3} size={5}>{r.course.title} ({r.people.length})</Heading>
          </CardBody>
          <Table stack="lg">
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Progress</th>
                <th scope="col">Last lesson</th>
                <th scope="col">Given</th>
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
                          <span className="text-sm text-secondary">{p.person.title ?? "Staff"}</span>
                        </>
                      ) : (
                        <>
                          <span className="font-semibold">{p.person.name}</span>
                          <span className="text-sm text-secondary">
                            {words.contactRelationship[p.person.relationship]} ·{" "}
                            <Link href={`/clients/${p.person.clientId}`} className="link link-hover">{p.person.client}</Link>
                          </span>
                        </>
                      )}
                    </span>
                  </th>
                  <td data-label="Progress">
                    {p.completedOn ? (
                      <Badge color="success" variant="soft">
                        <CircleCheck aria-hidden />
                        Finished {formatShortDay(p.completedOn)}
                      </Badge>
                    ) : (
                      <span className="flex min-w-32 max-w-48 flex-col gap-1.5">
                        <span className="text-sm tabular-nums">{p.done} of {r.course!.lessons} lessons</span>
                        <Progress color="primary" size="sm" value={p.done} max={r.course!.lessons} aria-label={`${p.done} of ${r.course!.lessons} lessons`} />
                      </span>
                    )}
                  </td>
                  <td data-label="Last lesson" className="tabular-nums">{p.lastDoneOn ? formatShortDay(p.lastDoneOn) : "–"}</td>
                  <td data-label="Given" className="tabular-nums">{formatShortDay(p.assignedOn)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  );
}
