import { Badge, Card, CardBody, EmptyState, Heading, List, ListRow, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { StaffDocument } from "@tendline/contracts";
import { ChevronRight, FileText, ListChecks } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { StateLabel, type Tone } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { getProfile } from "./data";
import { StepTick } from "./step-tick";

export async function generateMetadata() {
  return { title: (await getWords()).t.settings.profile };
}

const SOON_DAYS = 30;

/**
 * STAFF-05 to STAFF-07: how the office and colleagues see this person, the
 * files the office keeps on them, and their own onboarding steps. One column
 * on a phone; from 56rem of page the details sit beside the files and steps.
 */
export default async function ProfilePage() {
  const [me, { documents, checklists, directory }, { t, terms, f }] = await Promise.all([signedIn(), getProfile(), getWords()]);
  const w = t.settings;
  const d = t.people.documents;
  const c = t.people.checklists;
  const listed = directory.items.find((p) => p.id === me.id);
  const none = <span className="text-secondary">{w.notSet}</span>;
  const expiry = (x: StaffDocument): { text: string; tone: Tone } | null =>
    x.daysLeft === null ? null : x.daysLeft < 0 ? { text: d.expired, tone: "error" } : x.daysLeft <= SOON_DAYS ? { text: d.expiring, tone: "warning" } : { text: d.current, tone: "ok" };

  return (
    <>
      <AppBar start={<BackLink href="/settings" label={w.back} />} title={w.profile} />
      <main className={`${PAGE} @container pb-28 lg:pb-12`}>
        <div className="flex flex-col gap-4 md:gap-5 @4xl:grid @4xl:grid-cols-[22rem_minmax(0,1fr)] @4xl:items-start">
          <section aria-labelledby="details" className="flex flex-col gap-3">
            <Heading level={2} size={5} id="details">{w.details}</Heading>
            <Card>
              <CardBody className="gap-3">
                <MetadataList layout="stack">
                  <MetadataItem label={t.people.directory.name}>{me.name}</MetadataItem>
                  <MetadataItem label={w.role}>{[me.title, ...me.roles.map((r) => terms.staffRole[r])].filter((x, i, all) => x && all.indexOf(x) === i).join(", ")}</MetadataItem>
                  <MetadataItem label={w.email}><span className="break-all">{me.email}</span></MetadataItem>
                  <MetadataItem label={w.phone}>{listed?.phone ? f.phone(listed.phone) : none}</MetadataItem>
                  <MetadataItem label={w.region}>{listed?.region ?? none}</MetadataItem>
                </MetadataList>
                <p className="text-sm text-secondary">{w.changeDetails}</p>
              </CardBody>
            </Card>
          </section>

          <div className="flex min-w-0 flex-col gap-4 md:gap-5">
            <section aria-labelledby="documents" className="flex flex-col gap-3">
              <div className="flex flex-col gap-0.5">
                <Heading level={2} size={5} id="documents">{d.mineTitle}</Heading>
                <p className="max-w-prose text-sm text-secondary">{d.mineLede}</p>
              </div>
              <Card className="overflow-hidden">
                {documents.items.length ? (
                  <List aria-labelledby="documents">
                    {documents.items.map((x) => {
                      const state = expiry(x);
                      return (
                        <ListRow key={x.id} className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
                          <FileText aria-hidden className="size-5 shrink-0 text-primary" />
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <a href={`/staff-documents/${x.id}/file`} target="_blank" rel="noopener" className="row-link font-semibold text-base-content no-underline">{x.title}</a>
                            <span className="text-sm text-secondary">
                              {[terms.staffDocumentKind[x.kind], x.expiresOn ? `${d.expires}: ${f.shortDay(x.expiresOn)}, ${x.expiresOn.slice(0, 4)}` : d.noExpiry].join(" · ")}
                            </span>
                          </span>
                          {state && <StateLabel {...state} />}
                          <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                        </ListRow>
                      );
                    })}
                  </List>
                ) : (
                  <CardBody>
                    <EmptyState size="sm" icon={<FileText aria-hidden />} title={d.none} description={d.noneMine} />
                  </CardBody>
                )}
              </Card>
            </section>

            <section aria-labelledby="steps" className="flex flex-col gap-3">
              <div className="flex flex-col gap-0.5">
                <Heading level={2} size={5} id="steps">{c.mineTitle}</Heading>
                <p className="max-w-prose text-sm text-secondary">{c.mineLede}</p>
              </div>
              {checklists.lists.length === 0 ? (
                <Card>
                  <CardBody>
                    <EmptyState size="sm" icon={<ListChecks aria-hidden />} title={c.mineNone} description={c.mineNoneText} />
                  </CardBody>
                </Card>
              ) : (
                checklists.lists.map((l) => (
                  <Card key={l.list}>
                    <CardBody className="gap-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <Heading level={3} size={6}>{terms.checklist[l.list]}</Heading>
                        <Badge variant="soft" color={l.done === l.items.length ? "success" : undefined}>{c.progress(l.done, l.items.length)}</Badge>
                      </div>
                      <List>
                        {l.items.map((i) => (
                          <ListRow key={i.id} className="items-start gap-3 px-0">
                            <StepTick itemId={i.id} title={i.title} done={i.done !== null} disabled={!i.canTick} />
                            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                              <span>{i.title}</span>
                              <span className="text-sm text-secondary">
                                {i.done
                                  ? i.done.by
                                    ? c.doneBy(i.done.by.id === me.id ? c.you : i.done.by.name, f.shortDay(i.done.at.slice(0, 10)))
                                    : c.doneAt(f.shortDay(i.done.at.slice(0, 10)))
                                  : i.canTick
                                    ? terms.checklistWho[i.who]
                                    : c.officeTicks}
                              </span>
                            </span>
                          </ListRow>
                        ))}
                      </List>
                    </CardBody>
                  </Card>
                ))
              )}
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
