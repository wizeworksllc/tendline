import Link from "next/link";
import { Button, Card, CardBody, Heading, List, ListRow, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { FieldIncidentTab, Incident } from "@tendline/contracts";
import { CircleCheck, Clock, Pencil } from "@tendline/ui/icons";
import { clientText, kindName } from "@/app/incidents/kind";
import { RecordColumns } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";
import { incidentsHref } from "@/lib/incidents";

const dim = (text: string) => <span className="text-secondary">{text}</span>;
const block = (text: string) => <span className="whitespace-pre-line">{text}</span>;

/**
 * QA-01 to QA-03 (D-100, D-151): one incident on its own page: what was reported in the main column, the rest beside it.
 * What was reported, who reviews it or what they said, and the corrective
 * actions, with "Open task" on the reader's own. Change is the reporter's,
 * until it is reviewed.
 */
export function IncidentPanel({ x, view, client, today, words }: { x: Incident; view: FieldIncidentTab; client: string | null; today: string; words: Words }) {
  const { lang, t, terms, f } = words;
  const w = t.incidents;
  const when = f.dayTime(x.reportedAt, today);
  const there = [x.mine ? w.you : x.reportedBy.name, ...x.staff.filter((s) => s.id !== x.reportedBy.id).map((s) => s.name)].join(", ");
  return (
    <RecordColumns main={
      <Card>
        <CardBody className="gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <Heading level={2} size={4}>{kindName(x.kind, lang, terms)}</Heading>
                {x.review ? <StateLabel text={w.reviewed} tone="ok" /> : <StateLabel text={w.waiting} tone="muted" />}
              </span>
              <span>{`${f.longDay(x.occurredAt.day)}, ${f.clock(x.occurredAt.time)} · ${x.place}`}</span>
              <span className="text-sm text-secondary">{x.mine ? w.youReported(when) : w.reportedAt(x.reportedBy.name, when)}</span>
            </div>
            {x.mine && x.can.edit && (
              <Button render={<Link href={incidentsHref(view, { client, report: x.id })} />}>
                <Pencil aria-hidden />
                {w.change}
              </Button>
            )}
          </div>
          <MetadataList layout="stack">
            <MetadataItem label={w.client}>{clientText(x, w) ?? dim(w.noClient)}</MetadataItem>
            <MetadataItem label={w.whatHappened}>{block(x.whatHappened)}</MetadataItem>
            <MetadataItem label={w.injuries}>{x.injuries ? block(x.injuries) : dim(w.noOneHurt)}</MetadataItem>
            {x.sirAnswers && <MetadataItem label={w.sirQuestion}>{x.sirAnswers.length ? <ul className="flex flex-col gap-0.5">{x.sirAnswers.map((a) => <li key={a}>{terms.sirAnswer[a]}</li>)}</ul> : w.sirNone}</MetadataItem>}
            <MetadataItem label={w.actionTaken}>{x.actionTaken ? block(x.actionTaken) : dim(w.notWritten)}</MetadataItem>
            <MetadataItem label={w.staff}>{there}</MetadataItem>
          </MetadataList>
        </CardBody>
      </Card>
    } side={<>
      <Card>
        <CardBody className="gap-2.5">
          <Heading level={2} size={5}>{w.review}</Heading>
          {x.review ? (
            <>
              <span className="flex items-start gap-2.5">
                <CircleCheck aria-hidden className="mt-0.5 size-4.5 shrink-0 text-success" />
                {w.reviewedLine(x.review.by, f.dayTime(x.review.at, today))}
              </span>
              {x.review.note && <p className="rounded-field bg-base-200 px-3.5 py-3 whitespace-pre-line">{x.review.note}</p>}
            </>
          ) : (
            <span className="flex items-start gap-2.5">
              <Clock aria-hidden className="mt-0.5 size-4.5 shrink-0 text-secondary" />
              <span className="flex flex-col gap-0.5">
                {w.reviewsIt(x.supervisor?.name ?? null)}
                {x.mine && x.can.edit && <span className="text-sm text-secondary">{w.untilReviewed}</span>}
              </span>
            </span>
          )}
        </CardBody>
      </Card>

      {x.actions.length > 0 && (
        <Card className="overflow-hidden">
          <CardBody className="pb-1">
            <Heading level={2} size={5}>{w.actions}</Heading>
          </CardBody>
          <List aria-label={w.actions}>
            {x.actions.map((a) => (
              <ListRow key={a.id} className="flex-wrap items-center gap-x-3 gap-y-1 border-t border-base-300 px-4 py-3 md:px-6">
                <span className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
                  <span className="font-semibold">{a.what}</span>
                  <span className="text-sm text-secondary">{w.actionLine(a.yours ? null : a.assignee.name, f.shortDay(a.dueOn))}</span>
                </span>
                <StateLabel text={terms.taskState[a.state]} tone={a.state === "overdue" ? "error" : a.state === "done" ? "ok" : "muted"} />
                {a.yours && !a.done && (
                  <Link href={`/tasks/${a.id}`} className="inline-flex min-h-11 items-center text-sm font-semibold">
                    {w.openTask}
                  </Link>
                )}
              </ListRow>
            ))}
          </List>
        </Card>
      )}
    </>} />
  );
}
