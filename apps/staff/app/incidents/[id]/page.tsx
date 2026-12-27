import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, MetadataItem, MetadataList, Table } from "@wizeworks/silicaui-react";
import { PersonAvatar } from "@/components/person-avatar";
import { PageCrumbs, RecordColumns, RecordHeader, RecordSection } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { DoneDialog } from "@/app/tasks/dialogs";
import { getTask } from "@/app/tasks/data";
import { getWords } from "@/lib/lang";
import { ACTION_TONE, clientLabel, kindName } from "@/lib/incidents";
import { currentUser } from "@/lib/session";
import { getIncident, incidentOptions } from "../data";
import { ActionDialog, ReviewDialog } from "../dialogs";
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
    <article aria-labelledby="incident-title" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.title, href: "/incidents" }, { label: kind }]} />
      <RecordHeader
        titleId="incident-title"
        title={kind}
        badge={incident.review ? <StateLabel text={t.reviewed} tone="ok" /> : <StateLabel text={t.waiting} tone="warning" />}
        facts={[when, incident.place, clientLabel(incident, t)].join(" · ")}
        actions={
          <>
            {incident.can.review && !incident.review && <ReviewDialog id={incident.id} />}
            {incident.can.edit && <Link href={`/incidents/${incident.id}/edit`} className="btn">{t.change}</Link>}
          </>
        }
      />
      <RecordColumns
        main={
          <>
            {/* D-102: the office's special report comes first while a step is due. */}
            <SpecialCard incident={incident} people={options.people} me={me?.id ?? null} now={options.now} words={words} />
            <RecordSection id="facts-title" title={t.facts}>
              <CardBody>
                <MetadataList layout="stack">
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
            </RecordSection>
            <RecordSection id="actions-title" title={t.actions} action={incident.can.act && <ActionDialog id={incident.id} people={options.people} />} card={false}>
              {incident.actions.length ? (
                <Card className="@container">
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
                          <tr key={a.id} className="row-link-host">
                            <th scope="row" className="font-normal">
                              <span className="flex flex-col gap-0.5">
                                <Link href={`/tasks/${a.id}`} className="row-link font-semibold">{a.what}</Link>
                                {a.done && <span className="text-sm text-secondary">{t.actionDone(f.label(f.dayTime(a.done.at, today)), a.done.by)}{a.done.note ? ` · ${a.done.note}` : ""}</span>}
                              </span>
                            </th>
                            <td data-label={t.actionWho}>
                              <span className="flex items-center gap-2 whitespace-nowrap">
                                <PersonAvatar name={a.assignee.name} photoId={null} size="sm" label={false} className="flex-none" />
                                {a.assignee.name}
                              </span>
                            </td>
                            <td data-label={t.actionDue} className="whitespace-nowrap tabular-nums">{f.dateShort(a.dueOn)}</td>
                            <td><StateLabel text={terms.taskState[a.state]} tone={ACTION_TONE[a.state]} /></td>
                            <td className="w-px whitespace-nowrap text-end">{task && <span className="row-link-over"><DoneDialog task={task} next={null} size="sm" /></span>}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </Card>
              ) : (
                <p className="text-secondary">{t.noActions}</p>
              )}
              <p className="max-w-prose text-sm text-secondary">{t.actionsLede}</p>
            </RecordSection>
          </>
        }
        side={
          <RecordSection id="review-title" title={t.reviewTitle}>
            <CardBody className="gap-2">
              {incident.review ? (
                <>
                  <p className="text-sm text-secondary">{t.reviewedBy(incident.review.by, f.label(f.dayTime(incident.review.at, today)))}</p>
                  {incident.review.note && <p className="whitespace-pre-line">{incident.review.note}</p>}
                </>
              ) : (
                <p className="text-secondary">{incident.reportedBy.id === me?.id ? t.ownReport : t.waitingText}</p>
              )}
            </CardBody>
          </RecordSection>
        }
      />
    </article>
  );
}
