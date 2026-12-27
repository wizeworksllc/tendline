import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { SpecialReportList, SpecialReportRow } from "@tendline/contracts";
import { ShieldAlert } from "@tendline/ui/icons";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { clientLabel, kindName } from "@/lib/incidents";
import type { getWords } from "@/lib/lang";

type Words = Awaited<ReturnType<typeof getWords>>;

/**
 * QA-05, QA-06 (D-102): the Special reports list (a Status choice). Due: the soonest deadline
 * first, late ones in red. Sent: the last 30 days, kept for updates. D-64:
 * the incident's day is the row's one link.
 */
export function SpecialList({ list, words }: { list: SpecialReportList; words: Words }) {
  const { lang, t: all, terms, f } = words;
  const t = all.quality.special;
  const it = all.quality.incidents;
  const when = (x: SpecialReportRow) => f.label(f.dayTime(x.due ?? x.closedAt ?? list.now, list.now.day));
  const tone = (x: SpecialReportRow) => (x.state === "to_confirm" || x.state === "confirmed" ? (x.dueInMinutes !== null && x.dueInMinutes < 0 ? "error" : "warning") : "muted");
  const label = (x: SpecialReportRow) => (x.dueInMinutes !== null && x.dueInMinutes < 0 ? t.late : terms.specialReportState[x.state]);

  const table = (rows: SpecialReportRow[], sent: boolean) => (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <th scope="col">{t.colIncident}</th>
            <th scope="col">{t.colClient}</th>
            <th scope="col">{t.colCenter}</th>
            <th scope="col">{t.colState}</th>
            <th scope="col">{sent ? t.colSent : t.colNext}</th>
            {!sent && <th scope="col">{t.colDue}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((x) => {
            const kind = kindName(x.kind, lang, terms);
            return (
              <tr key={x.id} className="row-link-host">
                <th scope="row" className="font-normal">
                  <Link href={`/incidents/${x.incidentId}`} className="row-link font-semibold">{kind}</Link>
                </th>
                <td data-label={t.colClient}>
                  <span className="flex min-w-0 items-center gap-3">
                    {x.client && <PersonAvatar name={`${x.client.firstName} ${x.client.lastName}`} photoId={null} size="sm" label={false} className="flex-none" />}
                    <span className="min-w-0">{clientLabel({ client: x.client, clientHidden: false }, it)}</span>
                  </span>
                </td>
                <td data-label={t.colCenter}>{x.centers.join(", ")}</td>
                <td><StateLabel text={sent ? terms.specialReportState[x.state] : label(x)} tone={sent ? (x.state === "withdrawn" ? "muted" : "ok") : tone(x)} /></td>
                <td data-label={sent ? t.colSent : t.colNext} className="whitespace-nowrap">{sent ? when(x) : t.next[x.next]}</td>
                {!sent && (
                  <td data-label={t.colDue} className={`whitespace-nowrap tabular-nums ${x.dueInMinutes !== null && x.dueInMinutes < 0 ? "font-semibold text-error" : ""}`}>
                    {x.due ? `${when(x)} · ${t.left(x.dueInMinutes ?? 0)}` : "—"}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );

  return (
    <div className="flex flex-col gap-page">
      <p className="max-w-prose text-secondary">{t.lede}</p>
      <section aria-labelledby="special-due" className="flex flex-col gap-3">
        <Heading level={2} size={5} id="special-due">{t.due}</Heading>
        {list.due.length ? (
          table(list.due, false)
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<ShieldAlert aria-hidden />} title={t.noneDue} description={t.noneDueText} />
            </CardBody>
          </Card>
        )}
      </section>
      <section aria-labelledby="special-sent" className="flex flex-col gap-3">
        <Heading level={2} size={5} id="special-sent">{t.sent}</Heading>
        {list.sent.length ? table(list.sent, true) : <p className="text-secondary">{t.noneSent}</p>}
      </section>
    </div>
  );
}
