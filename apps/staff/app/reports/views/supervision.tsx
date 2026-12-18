import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { REPORT_MONTHS, type SupervisionReport, type SupervisionState } from "@tendline/contracts";
import { Users } from "@tendline/ui/icons";
import { StateLabel, type Tone } from "@/components/state-label";
import { RangeSelect } from "@/components/range-select";
import { getWords } from "@/lib/lang";
import { monthOptions, tenths } from "@/lib/reports";
import { rights } from "@/lib/rights";
import { ReportHeader } from "../report-header";
import { LogSupervisionDialog, RemoveSupervisionButton, SupervisionDialog } from "../supervision/dialogs";

/** SUP-03: short in the month still running is a warning; short in a month that has ended is missed. */
export const supervisionTone = (state: SupervisionState, ended: boolean): Tone => (state === "met" ? "ok" : state === "short" ? (ended ? "error" : "warning") : "muted");

/** SUP-01, SUP-03 (D-71): each person's month against the target, then the month's log. */
export async function SupervisionView({ r, query }: { r: SupervisionReport; query: Record<string, string> }) {
  const [{ lang, t, terms, f }, can] = await Promise.all([getWords(), rights()]);
  const w = t.clinical.supervision;
  const current = r.today.slice(0, 7);
  const ended = r.month < current;
  const short = r.rows.filter((x) => x.state === "short").length;
  const withHours = r.rows.filter((x) => x.state !== "no_hours").length;
  const options = { people: r.people, supervisors: r.supervisors, clients: r.clients, today: r.today };
  return (
    <>
      <ReportHeader name="supervision" about={w.about(short, withHours)} exportQuery={query}>
        <RangeSelect label={w.month} param="month" value={r.month} fallback={current} options={monthOptions(r.today, REPORT_MONTHS, lang)} />
        {r.canLog && <LogSupervisionDialog {...options} />}
      </ReportHeader>
      <p className="text-sm text-secondary">
        {w.target(tenths(r.target.percent), r.target.meetings)}{" "}
        {can.settings && <Link href="/settings/supervision" className="link">{t.shared.settingsNav.pages.supervision.label}</Link>}
      </p>

      <section aria-labelledby="by-person" className="flex flex-col gap-3">
        <Heading level={3} size={5} id="by-person">{w.byPerson} ({r.rows.length})</Heading>
        {r.rows.length ? (
          <Card className="@container">
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.person}</th>
                  <th scope="col">{w.supervisor}</th>
                  <th scope="col" className="text-right">{w.delivered}</th>
                  <th scope="col" className="text-right">{w.supervised}</th>
                  <th scope="col" className="text-right">{w.share}</th>
                  <th scope="col" className="text-right">{w.meetings}</th>
                  <th scope="col">{w.state}</th>
                </tr>
              </thead>
              <tbody>
                {r.rows.map((x) => (
                  <tr key={x.person.id}>
                    <th scope="row">{x.person.name}</th>
                    <td data-label={w.supervisor}>{x.supervisor?.name ?? <span className="text-secondary">{w.noSupervisor}</span>}</td>
                    <td data-label={w.delivered} className="text-right tabular-nums whitespace-nowrap">{w.hours(tenths(x.hours))}</td>
                    <td data-label={w.supervised} className="text-right tabular-nums whitespace-nowrap">{w.minutesOf(x.minutes, x.targetMinutes)}</td>
                    <td data-label={w.share} className="text-right tabular-nums">{x.share === null ? w.nothing : `${tenths(x.share)}%`}</td>
                    <td data-label={w.meetings} className="text-right tabular-nums whitespace-nowrap">{w.meetingsOf(x.meetings, r.target.meetings)}</td>
                    <td><StateLabel tone={supervisionTone(x.state, ended)} text={terms.supervisionState[x.state]} /></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<Users aria-hidden />} title={w.emptyPeople} description={w.emptyPeopleText} />
            </CardBody>
          </Card>
        )}
      </section>

      <section aria-labelledby="supervision-log" className="flex flex-col gap-3">
        <Heading level={3} size={5} id="supervision-log">{w.logged} ({r.logs.length})</Heading>
        {r.logs.length ? (
          <Card className="@container">
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.day}</th>
                  <th scope="col">{w.ledBy}</th>
                  <th scope="col">{w.people}</th>
                  <th scope="col" className="text-right">{w.minutes}</th>
                  <th scope="col">{w.how}</th>
                  <th scope="col"><span className="sr-only">{w.edit}</span></th>
                </tr>
              </thead>
              <tbody>
                {r.logs.map((x) => (
                  <tr key={x.id}>
                    <th scope="row" className="tabular-nums whitespace-nowrap">{f.dateShort(x.day)}</th>
                    <td data-label={w.ledBy}>{x.supervisor.name}</td>
                    <td data-label={w.people}>{x.people.map((p) => p.name).join(", ")}</td>
                    <td data-label={w.minutes} className="text-right tabular-nums">{x.minutes}</td>
                    <td data-label={w.how}>{`${terms.supervisionKind[x.kind]} · ${terms.supervisionMode[x.mode]}`}</td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <SupervisionDialog log={x} dayText={f.date(x.day)} {...options} />
                        {x.canChange && <RemoveSupervisionButton id={x.id} dayText={f.date(x.day)} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<Users aria-hidden />} title={w.emptyLog} description={w.emptyLogText} />
            </CardBody>
          </Card>
        )}
      </section>
    </>
  );
}
