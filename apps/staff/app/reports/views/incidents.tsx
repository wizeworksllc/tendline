import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { IncidentsReport } from "@tendline/contracts";
import { ShieldAlert } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { monthShort } from "@/lib/billing";
import { kindName } from "@/lib/incidents";
import { getWords } from "@/lib/lang";
import { ReportHeader } from "../report-header";

/** QA-04: incidents by kind for the last months, and every corrective action not done yet. */
export async function IncidentsView({ r, query }: { r: IncidentsReport; query: Record<string, string> }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.quality.report;
  const any = r.totals.some((n) => n > 0);
  return (
    <>
      <ReportHeader name="incidents" exportQuery={query} />

      <Card className="card-table @container">
        <CardBody className="pb-0">
          <Heading level={3} size={5}>{w.byKind}</Heading>
        </CardBody>
        {any ? (
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{t.quality.incidents.colKind}</th>
                {r.months.map((m) => <th key={m} scope="col" className="text-end">{monthShort(m, lang)}</th>)}
                <th scope="col" className="text-end">{w.total}</th>
              </tr>
            </thead>
            <tbody>
              {r.rows.map((x) => (
                <tr key={x.kind.id}>
                  <th scope="row" className="font-normal">{kindName(x.kind, lang, terms)}</th>
                  {x.counts.map((n, i) => <td key={r.months[i]} data-label={monthShort(r.months[i]!, lang)} className="text-end tabular-nums">{n}</td>)}
                  <td data-label={w.total} className="text-end font-semibold tabular-nums">{x.total}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{w.total}</th>
                {r.totals.map((n, i) => <td key={r.months[i]} data-label={monthShort(r.months[i]!, lang)} className="text-end font-semibold tabular-nums">{n}</td>)}
                <td data-label={w.total} className="text-end font-semibold tabular-nums">{r.totals.reduce((a, b) => a + b, 0)}</td>
              </tr>
            </tfoot>
          </Table>
        ) : (
          <CardBody>
            <EmptyState icon={<ShieldAlert aria-hidden />} title={w.noneTitle} description={w.noneText} />
          </CardBody>
        )}
      </Card>

      <Card className="card-table @container">
        <CardBody className="pb-0">
          <Heading level={3} size={5}>{w.open} ({r.actions.length})</Heading>
        </CardBody>
        {r.actions.length ? (
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{w.colWhat}</th>
                <th scope="col">{w.colOccurred}</th>
                <th scope="col">{w.colClient}</th>
                <th scope="col">{w.colWho}</th>
                <th scope="col">{w.colDue}</th>
                <th scope="col">{t.quality.incidents.colState}</th>
              </tr>
            </thead>
            <tbody>
              {r.actions.map((a) => (
                <tr key={a.id}>
                  <th scope="row" className="font-normal"><Link href={`/tasks/${a.id}`} className="link link-hover font-semibold">{a.what}</Link></th>
                  <td data-label={w.colOccurred}>
                    <Link href={`/incidents/${a.incidentId}`} className="link link-hover whitespace-nowrap">{`${kindName(a.kind, lang, terms)} · ${f.dateShort(a.occurredOn)}`}</Link>
                  </td>
                  <td data-label={w.colClient} className="whitespace-nowrap">{a.client ?? <span className="text-secondary">{t.quality.incidents.noClient}</span>}</td>
                  <td data-label={w.colWho} className="whitespace-nowrap">{a.assignee}</td>
                  <td data-label={w.colDue} className="whitespace-nowrap tabular-nums">{f.dateShort(a.dueOn)}</td>
                  <td>{a.overdue ? <StateLabel text={w.overdue} tone="error" /> : <StateLabel text={w.open1} tone="waiting" />}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <p className="text-secondary">{w.openNone}</p>
          </CardBody>
        )}
      </Card>
    </>
  );
}
