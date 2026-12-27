import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { DOCUMENT_KINDS, listSort, sortRows, type ClientDocuments, type DocumentKind, type PlanSummary } from "@tendline/contracts";
import { Download, FileText } from "@tendline/ui/icons";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { ONE_PAGE } from "@/components/record-lists/record-lists";
import { StateLabel } from "@/components/state-label";
import { fileSize } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { getClient, getClientPlans, getDocuments } from "../../../data";
import { EditDocumentDialog, RemoveDocumentButton, ShareSwitch, UploadDialog } from "./document-dialogs";
import { TabLede } from "@/components/tab-lede";
import { rights } from "@/lib/rights";
import { HeldList } from "../../held-list";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.documents.pageTitle };
}

type Kind = DocumentKind | "plan";
type Row = { id: string; title: string; kind: Kind; added: string | null; by: string | null; shared: boolean } & ({ file: ClientDocuments["items"][number]; plan?: never } | { plan: PlanSummary; file?: never });
// slop-ok: the columns of this one table
const KEYS = ["document", "kind", "added", "family"] as const;
type Key = (typeof KEYS)[number];
const START = "-added";

/** CLIENT-07, D-161: the files on the record, and the signed plans beside them. */
export default async function ClientDocumentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ kind?: string; sort?: string }>;
}) {
  const { id } = await params;
  const { kind, sort } = await searchParams;
  const { t, terms, f } = await getWords();
  const w = t.clients.documents;
  const [client, list, plans, can] = await Promise.all([getClient(id), getDocuments(id), getClientPlans(id), rights()]);
  if (!client || !list || !plans) notFound();
  const live = client.status !== "discharged";
  const open = live && can.clientEdit;
  // Signed plans are documents too; drafts and plans out for signature stay on the Plans tab.
  const signed = plans.items.filter((p) => p.status === "final" || p.status === "superseded");

  const kindName = (k: Kind) => (k === "plan" ? w.signedPlan : terms.documentKind[k]);
  const every: Row[] = [
    ...list.items.map((d) => ({ id: d.id, title: d.title, kind: d.kind, added: d.uploadedOn, by: d.uploadedBy?.name ?? null, shared: d.familyCanSee, file: d })),
    ...signed.map((p) => ({ id: p.id, title: p.title, kind: "plan" as const, added: p.finalOn, by: p.bcba?.name ?? null, shared: p.status === "final", plan: p })),
  ];
  // The filter is in the search bar, so a short list has none and shows every row.
  const many = every.length > ONE_PAGE;
  const kinds = (["plan", ...DOCUMENT_KINDS] as const).filter((k) => every.some((d) => d.kind === k));
  const shown = many ? kinds.find((k) => k === kind) : undefined;
  const items = sortRows(every.filter((d) => !shown || d.kind === shown), listSort(sort, KEYS, START), {
    document: (d) => d.title,
    kind: (d) => kindName(d.kind),
    added: (d) => d.added,
    family: (d) => Number(d.shared),
  });
  const columns: Record<Key, SortColumn<Key>> = {
    document: { key: "document", label: w.document, holds: "text" },
    kind: { key: "kind", label: w.kind, holds: "text" },
    added: { key: "added", label: w.added, holds: "date" },
    family: { key: "family", label: w.family, holds: "status" },
  };

  return (
    <div className="flex flex-col gap-page">
      <TabLede text={w.lede}>
        {open && <UploadDialog clientId={client.id} />}
      </TabLede>

      {!every.length ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<FileText aria-hidden />}
              title={w.none}
              description={open ? w.noneUpload : live ? w.noneLive : w.noneGone}
            />
          </CardBody>
        </Card>
      ) : (
        <HeldList
          rows={items.map((d) => ({ id: d.id, text: [d.title, kindName(d.kind), d.file?.fileName, d.by].filter(Boolean).join(" ") }))}
          total={every.length}
          find="findTitle"
          filters={[
            {
              key: "kind",
              label: w.kindFilter,
              icon: "kind",
              options: [{ value: "", label: w.all, count: every.length }, ...kinds.map((k) => ({ value: k, label: k === "plan" ? w.signedPlans : terms.documentKind[k], count: every.filter((d) => d.kind === k).length }))],
            },
          ]}
          columns={Object.values(columns)}
          start={START}
          noMatch={w.noMatch}
        >
          <Card>
            <Table size="sm" stack="2xl">
              <thead>
                <tr>
                  {KEYS.map((key) => <SortHead key={key} column={columns[key]} start={START} />)}
                  <th scope="col"><span className="sr-only">{t.clients.field.actions}</span></th>
                  <OpenHead label={t.shared.index.open} />
                </tr>
              </thead>
              <tbody>
                {items.map((d) => (
                  <RowShown key={d.id} id={d.id}>
                    <tr className="row-link-host">
                      <th scope="row" className="font-normal">
                        {d.file ? (
                          <>
                            <a href={`/documents/${d.id}/file`} target="_blank" rel="noopener" className="row-link font-semibold">{d.title}</a>
                            <div className="flex items-center gap-1.5 text-sm text-secondary">
                              <span className="truncate">{d.file.fileName}</span>
                              <span aria-hidden>·</span>
                              <span className="whitespace-nowrap">{fileSize(d.file.sizeBytes)}</span>
                              <a href={`/documents/${d.id}/file?download=1`} className="btn btn-ghost btn-xs btn-square row-link-over" aria-label={w.download(d.title)}>
                                <Download aria-hidden className="size-4" />
                              </a>
                            </div>
                          </>
                        ) : (
                          <>
                            <Link href={`/plans/${d.id}`} className="row-link font-semibold">{d.title}</Link>
                            <div className="text-sm text-secondary">{d.plan.status === "superseded" ? w.replaced(d.plan.version) : t.clients.field.version(d.plan.version)}</div>
                          </>
                        )}
                      </th>
                      <td className="@max-2xl:basis-full">{kindName(d.kind)}</td>
                      <td data-label={w.added}>
                        <span className="whitespace-nowrap @max-2xl:me-2">{d.added ? f.dateShort(d.added) : t.common.none}</span>
                        {d.by && (
                          <span className="flex items-center @max-2xl:inline-flex gap-1.5 text-sm whitespace-nowrap text-secondary">
                            <PersonAvatar name={d.by} photoId={null} size="xs" label={false} className="flex-none" />
                            {d.by}
                          </span>
                        )}
                      </td>
                      <td data-label={w.family}>
                        {d.plan ? (
                          <StateLabel text={d.shared ? w.sharedOnceSigned : w.noLongerShown} tone="muted" />
                        ) : open ? (
                          <span className="row-link-over inline-flex"><ShareSwitch clientId={client.id} document={d.file} /></span>
                        ) : (
                          <StateLabel text={d.shared ? w.shared : w.staffOnly} tone="muted" />
                        )}
                      </td>
                      <td className="text-right whitespace-nowrap">
                        {open && d.file && (
                          <span className="row-link-over inline-flex justify-end gap-2">
                            <EditDocumentDialog clientId={client.id} document={d.file} />
                            <RemoveDocumentButton clientId={client.id} document={d.file} />
                          </span>
                        )}
                      </td>
                      <OpenCell />
                    </tr>
                  </RowShown>
                ))}
              </tbody>
            </Table>
          </Card>
        </HeldList>
      )}

      <p className="max-w-prose text-sm text-secondary">
        {w.auditBefore} <Link href={`/settings/audit-log?client=${client.id}&days=90`} className="link">{w.auditLink}</Link>{w.auditAfter}
      </p>
    </div>
  );
}
