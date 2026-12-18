// STAFF-05, STAFF-06: a staff member's documents and onboarding and offboarding
// lists. The office sees them on the staff record with every control; each
// person sees their own on Settings: Profile.
import Link from "next/link";
import { Badge, Card, CardBody, EmptyState, Heading, List, ListColGrow, ListRow, Table } from "@wizeworks/silicaui-react";
import type { StaffChecklists, StaffDocuments } from "@tendline/contracts";
import { Download, FileText } from "@tendline/ui/icons";
import { Muted } from "@/components/definitions";
import { StateLabel, type Tone } from "@/components/state-label";
import { fileSize } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { EditStaffDocumentDialog, GiveListButton, RemoveStaffDocumentButton, StaffUploadDialog, StepTick } from "./people-controls";

/** Expired, expiring within 30 days, or current: one or two words (D-62). */
function expiry(daysLeft: number | null, w: { expired: string; expiring: string; current: string }): { text: string; tone: Tone } | null {
  if (daysLeft === null) return null;
  if (daysLeft < 0) return { text: w.expired, tone: "error" };
  return daysLeft <= 30 ? { text: w.expiring, tone: "warning" } : { text: w.current, tone: "ok" };
}

/** STAFF-05: the files. `office` adds upload, edit and remove. */
export async function StaffDocumentsPanel({ list, person, office, mine = false }: { list: StaffDocuments; person: { id: string; name: string }; office: boolean; mine?: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.people.documents;
  return (
    <section aria-labelledby="staff-documents" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Heading level={2} size={5} id="staff-documents">{mine ? w.mineTitle : w.title}</Heading>
          <p className="max-w-prose text-secondary">{mine ? w.mineLede : w.lede(person.name)}</p>
        </div>
        {office && <StaffUploadDialog staffId={person.id} name={person.name} />}
      </div>
      {list.items.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState size="sm" icon={<FileText aria-hidden />} title={w.none} description={office ? w.noneOffice : w.noneMine} />
          </CardBody>
        </Card>
      ) : (
        <div className="@container">
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.document}</th>
                  <th scope="col">{w.kind}</th>
                  <th scope="col">{w.expires}</th>
                  <th scope="col">{w.added}</th>
                  {office && <th scope="col"><span className="sr-only">{w.actions}</span></th>}
                </tr>
              </thead>
              <tbody>
                {list.items.map((d) => {
                  const state = expiry(d.daysLeft, w);
                  return (
                    <tr key={d.id}>
                      <th scope="row">
                        <a href={`/staff-documents/${d.id}/file`} target="_blank" rel="noopener" className="link link-hover">{d.title}</a>
                        <div className="flex items-center gap-1.5 font-normal text-secondary">
                          <span className="truncate">{d.fileName}</span>
                          <span aria-hidden>·</span>
                          <span className="whitespace-nowrap">{fileSize(d.sizeBytes)}</span>
                          <a href={`/staff-documents/${d.id}/file?download=1`} className="btn btn-ghost btn-xs btn-square" aria-label={w.download(d.title)}>
                            <Download aria-hidden className="size-4" />
                          </a>
                        </div>
                      </th>
                      <td data-label={w.kind}>{terms.staffDocumentKind[d.kind]}</td>
                      <td data-label={w.expires}>
                        {d.expiresOn ? (
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="whitespace-nowrap">{f.dateShort(d.expiresOn)}</span>
                            {state && <StateLabel {...state} size="sm" />}
                          </span>
                        ) : (
                          <Muted>{w.noExpiry}</Muted>
                        )}
                      </td>
                      <td data-label={w.added}>
                        <span className="whitespace-nowrap">{f.dateShort(d.uploadedOn)}</span>
                        {d.uploadedBy && <div className="text-secondary">{d.uploadedBy.name}</div>}
                      </td>
                      {office && (
                        <td className="whitespace-nowrap text-right">
                          <span className="flex justify-end gap-2">
                            <EditStaffDocumentDialog document={d} />
                            <RemoveStaffDocumentButton document={d} />
                          </span>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        </div>
      )}
    </section>
  );
}

/** STAFF-06: the person's lists, one card each, steps in order with who ticked each and when. */
export async function ChecklistsPanel({ data, person, office, mine = false }: { data: StaffChecklists; person: { id: string; name: string }; office: boolean; mine?: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.people.checklists;
  const give = (list: "onboarding" | "offboarding") =>
    data.lists.some((l) => l.list === list) ? w.addNew : list === "onboarding" ? w.startOnboarding : w.startOffboarding;
  return (
    <section aria-labelledby="staff-checklists" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Heading level={2} size={5} id="staff-checklists">{mine ? w.mineTitle : w.title}</Heading>
          <p className="max-w-prose text-secondary">{mine ? w.mineLede : w.lede}</p>
        </div>
        {office && data.canGive.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {data.canGive.map((list) => <GiveListButton key={list} staffId={person.id} list={list} label={give(list)} />)}
          </div>
        )}
      </div>
      {data.lists.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              size="sm"
              title={mine ? w.mineNone : w.none}
              description={mine ? w.mineNoneText : w.noneText}
              actions={office ? <Link href="/settings/onboarding" className="link link-primary">{w.keepSteps}</Link> : undefined}
            />
          </CardBody>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {data.lists.map((l) => (
            <Card key={l.list}>
              <CardBody className="gap-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Heading level={3} size={6}>{terms.checklist[l.list]}</Heading>
                  <Badge variant="soft" color={l.done === l.items.length ? "success" : undefined}>{w.progress(l.done, l.items.length)}</Badge>
                </div>
                <p className="text-sm text-secondary">{w.started(f.dateShort(l.givenOn))}</p>
                <List>
                  {l.items.map((i) => (
                    <ListRow key={i.id} className="items-start">
                      <StepTick itemId={i.id} title={i.title} done={i.done !== null} disabled={!i.canTick} />
                      <ListColGrow className="flex flex-col gap-0.5">
                        <span>{i.title}</span>
                        <span className="text-sm text-secondary">
                          {i.done
                            ? i.done.by
                              ? w.doneBy(i.done.by.id === person.id && mine ? w.you : i.done.by.name, f.dateShort(i.done.at.slice(0, 10)))
                              : w.doneAt(f.dateShort(i.done.at.slice(0, 10)))
                            : mine && !i.canTick
                              ? w.officeTicks
                              : terms.checklistWho[i.who]}
                        </span>
                      </ListColGrow>
                    </ListRow>
                  ))}
                </List>
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
