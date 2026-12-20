import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, Card, CardBody, Heading, MetadataItem, MetadataList, Table } from "@wizeworks/silicaui-react";
import { PageHeader } from "@tendline/ui/page-header";
import { StateLabel } from "@/components/state-label";
import { DoneDialog } from "@/app/tasks/dialogs";
import { getTask } from "@/app/tasks/data";
import { getWords } from "@/lib/lang";
import { ACTION_TONE, clientLabel, kindName } from "@/lib/incidents";
import { currentUser } from "@/lib/session";
import { getIncident, incidentOptions } from "../data";
import { ActionDialog, IncidentDialog, ReviewDialog } from "../dialogs";
import { SpecialCard } from "../special-card";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.quality.incidents.title };
}

/**
 * QA-01 to QA-03: one incident in full, its review and its corrective
 * actions. Those who review it mark it reviewed and add actions; the
 * reporter changes it until then. A notice about it opens here; the address
 * holds only its ID.
 */
export default async function IncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [incident, options, me, words] = await Promise.all([getIncident(id), incidentOptions(), currentUser(), getWords()]);
  if (!incident) notFound();
  const { lang, terms, f } = words;
  const t = words.t.quality.incidents;
  const today = options.now.day;
  const when = f.label(f.dayTime(incident.occurredAt, today));
  const kind = kindName(incident.kind, lang, terms);
  const blank = <span className="text-secondary">{t.notEntered}</span>;
  // The task, to mark an action done with the tasks' own dialog.
  const open = await Promise.all(incident.actions.filter((a) => a.can.finish).map((a) => getTask(a.id)));

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/incidents">{t.title}</Link></li>
        <li><span aria-current="page">{kind}</span></li>
      </Breadcrumb>
      <PageHeader
        title={`${kind} · ${when}`}
        description={incident.review ? <StateLabel text={t.reviewed} tone="ok" /> : <StateLabel text={t.waiting} tone="warning" />}
        actions={
          <>
            {incident.can.edit && <IncidentDialog incident={incident} options={options} now={options.now} trigger={<button type="button" className="btn">{t.change}</button>} />}
            {incident.can.review && !incident.review && <ReviewDialog id={incident.id} />}
          </>
        }
      />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* D-102: the office's special report comes first while a step is due. */}
          <SpecialCard incident={incident} people={options.people} me={me?.id ?? null} now={options.now} words={words} />
          <Card>
            <CardBody className="gap-4">
              <Heading level={2} size={5}>{t.facts}</Heading>
              <MetadataList className="grid-cols-1 gap-x-6 sm:grid-cols-[max-content_1fr] [&_.metadata-list-value]:text-start">
                <MetadataItem label={t.occurred}>{when}</MetadataItem>
                <MetadataItem label={t.place}>{incident.place}</MetadataItem>
                <MetadataItem label={t.kind}>{kind}</MetadataItem>
                <MetadataItem label={t.colClient}>
                  {incident.client ? <Link href={`/individuals/${incident.client.id}/incidents`} className="link">{clientLabel(incident, t)}</Link> : clientLabel(incident, t)}
                </MetadataItem>
                <MetadataItem label={t.staffInvolved}>{incident.staff.length ? incident.staff.map((s) => s.name).join(", ") : <span className="text-secondary">{t.staffNone}</span>}</MetadataItem>
                <MetadataItem label={t.whatHappened}><span className="whitespace-pre-line">{incident.whatHappened}</span></MetadataItem>
                <MetadataItem label={t.injuries}>{incident.injuries ? <span className="whitespace-pre-line">{incident.injuries}</span> : blank}</MetadataItem>
                {incident.sirAnswers && (
                  <MetadataItem label={t.sirQuestion}>{incident.sirAnswers.length ? <ul className="flex flex-col gap-0.5">{incident.sirAnswers.map((a) => <li key={a}>{terms.sirAnswer[a]}</li>)}</ul> : t.sirNone}</MetadataItem>
                )}
                <MetadataItem label={t.actionTaken}>{incident.actionTaken ? <span className="whitespace-pre-line">{incident.actionTaken}</span> : blank}</MetadataItem>
                <MetadataItem label={t.reportedBy}>{`${incident.reportedBy.name} · ${f.label(f.dayTime(incident.reportedAt, today))}`}</MetadataItem>
              </MetadataList>
            </CardBody>
          </Card>
          <section aria-labelledby="actions-title" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <Heading level={2} size={5} id="actions-title">{t.actions}</Heading>
                <p className="max-w-prose text-sm text-secondary">{t.actionsLede}</p>
              </div>
              {incident.can.act && <ActionDialog id={incident.id} people={options.people} />}
            </div>
            {incident.actions.length ? (
              <Card>
                <Table size="sm" stack="xl">
                  <thead>
                    <tr>
                      <th scope="col">{t.actionWhat}</th>
                      <th scope="col">{t.actionWho}</th>
                      <th scope="col">{t.actionDue}</th>
                      <th scope="col">{t.colState}</th>
                      <th scope="col" className="w-px"><span className="sr-only">{t.colDo}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {incident.actions.map((a) => {
                      const task = open.find((x) => x?.id === a.id);
                      return (
                        <tr key={a.id}>
                          <th scope="row" className="font-normal">
                            <span className="flex flex-col gap-0.5">
                              <Link href={`/tasks/${a.id}`} className="link font-semibold">{a.what}</Link>
                              {a.done && <span className="text-sm text-secondary">{t.actionDone(f.label(f.dayTime(a.done.at, today)), a.done.by)}{a.done.note ? ` · ${a.done.note}` : ""}</span>}
                            </span>
                          </th>
                          <td data-label={t.actionWho} className="whitespace-nowrap">{a.assignee.name}</td>
                          <td data-label={t.actionDue} className="whitespace-nowrap tabular-nums">{f.dateShort(a.dueOn)}</td>
                          <td><StateLabel text={terms.taskState[a.state]} tone={ACTION_TONE[a.state]} /></td>
                          <td className="w-px whitespace-nowrap text-end">{task && <DoneDialog task={task} next={null} size="sm" />}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              </Card>
            ) : (
              <p className="text-secondary">{t.noActions}</p>
            )}
          </section>
        </div>
        <Card>
          <CardBody className="gap-2">
            <Heading level={2} size={5}>{t.reviewTitle}</Heading>
            {incident.review ? (
              <>
                <p className="text-sm text-secondary">{t.reviewedBy(incident.review.by, f.label(f.dayTime(incident.review.at, today)))}</p>
                {incident.review.note && <p className="whitespace-pre-line">{incident.review.note}</p>}
              </>
            ) : (
              <p className="text-secondary">{incident.reportedBy.id === me?.id ? t.ownReport : t.waitingText}</p>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
