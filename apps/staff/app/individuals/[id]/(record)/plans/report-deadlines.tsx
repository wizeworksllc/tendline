import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { ClientReportDeadlines } from "@tendline/contracts";
import { FileClock } from "@tendline/ui/icons";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { dueHref, dueTone } from "@/lib/report-deadlines";
import { AddScheduleDialog, ChangeScheduleDialog, StopScheduleButton } from "./report-deadline-dialogs";

/**
 * RPT-01, RPT-02 (D-69): the reports this client needs on a date, who writes
 * each and how often, then the reports already due. Shown under the plans,
 * since a report is met by a plan of its kind made final.
 */
export async function ReportDeadlines({ clientId, data, today, canWrite, open }: { clientId: string; data: ClientReportDeadlines; today: string; canWrite: boolean; open: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.clinical.schedules;
  const add = canWrite && open && data.kinds.length > 0 && data.writers.length > 0;
  const past = data.history.filter((d) => d.metOn !== null || d.state === "late");
  return (
    <section aria-labelledby="reports-due" className="flex flex-col gap-3">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Heading level={2} size={5} id="reports-due">{w.title}</Heading>
          <p className="max-w-prose text-secondary">{w.lede}</p>
        </div>
        {add && <AddScheduleDialog clientId={clientId} data={data} today={today} />}
      </div>

      {data.items.length ? (
        <div className="@container">
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.kind}</th>
                  <th scope="col">{w.writer}</th>
                  <th scope="col">{w.repeats}</th>
                  <th scope="col">{w.nextDue}</th>
                  <th scope="col">{w.state}</th>
                  {canWrite && (
                    <th scope="col" className="w-px">
                      <span className="sr-only">{w.actions}</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {data.items.map((s) => (
                  <tr key={s.id}>
                    <th scope="row">{s.kind.name}</th>
                    <td data-label={w.writer}>
                      <span className="inline-flex items-center gap-2 whitespace-nowrap">
                        <PersonAvatar name={s.writer.name} photoId={null} size="sm" label={false} className="flex-none" />
                        {s.writer.name}
                      </span>
                    </td>
                    <td data-label={w.repeats}>{s.everyMonths ? w.every(s.everyMonths) : w.once}</td>
                    <td data-label={w.nextDue} className="tabular-nums">
                      {s.next ? <Link href={dueHref(s.next)} className="link link-hover">{f.dateShort(s.next.dueOn)}</Link> : "–"}
                    </td>
                    <td>{s.next ? <StateLabel tone={dueTone(s.next, today)} text={terms.reportDueState[s.next.state]} /> : "–"}</td>
                    {canWrite && (
                      <td className="whitespace-nowrap text-end">
                        <span className="inline-flex gap-2">
                          <ChangeScheduleDialog clientId={clientId} schedule={s} writers={data.writers} />
                          <StopScheduleButton clientId={clientId} schedule={s} />
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<FileClock aria-hidden />}
              title={w.none}
              description={canWrite && open && !data.kinds.length ? w.noKinds : w.noneText}
            />
          </CardBody>
        </Card>
      )}

      {past.length > 0 && (
        <div className="@container flex flex-col gap-3">
          <Heading level={3} size={6}>{w.earlier}</Heading>
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.kind}</th>
                  <th scope="col">{w.due}</th>
                  <th scope="col">{w.met}</th>
                  <th scope="col">{w.state}</th>
                </tr>
              </thead>
              <tbody>
                {past.map((d) => (
                  <tr key={d.id} className="row-link-host">
                    <th scope="row">
                      <Link href={dueHref(d)} className="link link-hover row-link">{d.kind.name}</Link>
                    </th>
                    <td data-label={w.due} className="tabular-nums">{f.dateShort(d.dueOn)}</td>
                    <td data-label={w.met} className="tabular-nums">{d.metOn ? f.dateShort(d.metOn) : w.notMet}</td>
                    <td><StateLabel tone={dueTone(d, today)} text={terms.reportDueState[d.state]} /></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>
      )}
    </section>
  );
}
