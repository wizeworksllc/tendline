import { Card, CardBody, EmptyState, Heading, List, ListRow, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import { ShieldAlert } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { getIncident } from "../data";
import { clientText, kindName } from "../kind";

export async function generateMetadata() {
  return { title: (await getWords()).t.incidents.title };
}

/** QA-01, QA-02: one incident as reported, its review, and its corrective actions. A notice about a review opens here. */
export default async function IncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [x, today, { lang, t, terms, f }] = await Promise.all([getIncident(id), readerToday(), getWords()]);
  const w = t.incidents;
  const blank = <span className="text-secondary">{w.notEntered}</span>;
  return (
    <>
      <AppBar start={<BackLink href="/incidents" label={w.back} />} title={w.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        {!x ? (
          <Card>
            <CardBody>
              <EmptyState icon={<ShieldAlert aria-hidden />} title={w.notFound} description={w.notFoundText} />
            </CardBody>
          </Card>
        ) : (
          <>
            <Card>
              <CardBody className="gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Heading level={2} size={5}>{`${kindName(x.kind, lang, terms)} · ${f.dayTime(x.occurredAt, today)}`}</Heading>
                  {x.review ? <StateLabel text={w.reviewed} tone="ok" /> : <StateLabel text={w.waiting} tone="muted" />}
                </div>
                <MetadataList className="grid-cols-1 gap-x-6 sm:grid-cols-[max-content_1fr] [&_.metadata-list-value]:text-start">
                  <MetadataItem label={w.place}>{x.place}</MetadataItem>
                  <MetadataItem label={w.client}>{clientText(x, w) ?? <span className="text-secondary">{w.noClient}</span>}</MetadataItem>
                  <MetadataItem label={w.staff}>{x.staff.length ? x.staff.map((s) => s.name).join(", ") : <span className="text-secondary">{w.staffNone}</span>}</MetadataItem>
                  <MetadataItem label={w.whatHappened}><span className="whitespace-pre-line">{x.whatHappened}</span></MetadataItem>
                  <MetadataItem label={w.injuries}>{x.injuries ? <span className="whitespace-pre-line">{x.injuries}</span> : blank}</MetadataItem>
                  <MetadataItem label={w.actionTaken}>{x.actionTaken ? <span className="whitespace-pre-line">{x.actionTaken}</span> : blank}</MetadataItem>
                </MetadataList>
                <span className="text-sm text-secondary">{w.reportedBy(x.reportedBy.name)}</span>
              </CardBody>
            </Card>
            <Card>
              <CardBody className="gap-2">
                <Heading level={2} size={5}>{w.review}</Heading>
                {x.review ? (
                  <>
                    <span className="text-sm text-secondary">{w.reviewedBy(f.dayTime(x.review.at, today), x.review.by)}</span>
                    {x.review.note && <p className="whitespace-pre-line">{x.review.note}</p>}
                  </>
                ) : (
                  <p className="text-secondary">{w.waitingText}</p>
                )}
              </CardBody>
            </Card>
            {x.actions.length > 0 && (
              <Card className="overflow-hidden">
                <CardBody className="gap-2 pb-0">
                  <Heading level={2} size={5}>{w.actions}</Heading>
                </CardBody>
                <List aria-label={w.actions}>
                  {x.actions.map((a) => (
                    <ListRow key={a.id} className="items-center gap-3 px-4 py-3 md:px-5">
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="font-semibold">{a.what}</span>
                        <span className="text-sm text-secondary">{w.actionDue(f.shortDay(a.dueOn), a.assignee.name)}</span>
                      </span>
                      <StateLabel text={terms.taskState[a.state]} tone={a.state === "overdue" ? "error" : a.state === "done" ? "ok" : "muted"} />
                    </ListRow>
                  ))}
                </List>
              </Card>
            )}
          </>
        )}
      </main>
    </>
  );
}
