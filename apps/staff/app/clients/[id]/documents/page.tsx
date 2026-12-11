import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { DOCUMENT_KINDS, type DocumentKind } from "@tendline/contracts";
import { Download, FileText } from "@tendline/ui/icons";
import { FilterPills } from "@/components/filter-pills";
import { StateLabel } from "@/components/state-label";
import { fileSize } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { getClient, getClientPlans, getDocuments } from "../../data";
import { EditDocumentDialog, RemoveDocumentButton, ShareSwitch, UploadDialog } from "./document-dialogs";
import { rights } from "@/lib/rights";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.documents.pageTitle };
}

type Shown = DocumentKind | "plan" | "all";

/** CLIENT-07: the files on the record, and the signed plans beside them. */
export default async function ClientDocumentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const { id } = await params;
  const { kind } = await searchParams;
  const { t, terms, f } = await getWords();
  const w = t.clients.documents;
  const [client, list, plans, can] = await Promise.all([getClient(id), getDocuments(id), getClientPlans(id), rights()]);
  if (!client || !list || !plans) notFound();
  const live = client.status !== "discharged";
  const open = live && can.clientEdit;
  // Signed plans are documents too; drafts and plans out for signature stay on the Plans tab.
  const signed = plans.items.filter((p) => p.status === "final" || p.status === "superseded");

  const counts = new Map<Shown, number>([["all", list.items.length + signed.length]]);
  for (const d of list.items) counts.set(d.kind, (counts.get(d.kind) ?? 0) + 1);
  if (signed.length) counts.set("plan", signed.length);
  const shown: Shown = kind && counts.has(kind as Shown) ? (kind as Shown) : "all";
  const kinds: Shown[] = ["all", ...(signed.length ? (["plan"] as const) : []), ...DOCUMENT_KINDS.filter((k) => counts.has(k))];
  const label = (k: Shown) => (k === "all" ? w.all : k === "plan" ? w.signedPlans : terms.documentKind[k]);
  const href = (k: Shown) => (k === "all" ? `/clients/${client.id}/documents` : `/clients/${client.id}/documents?kind=${k}`);

  const uploads = shown === "all" ? list.items : shown === "plan" ? [] : list.items.filter((d) => d.kind === shown);
  const planRows = shown === "all" || shown === "plan" ? signed : [];
  const empty = uploads.length === 0 && planRows.length === 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-secondary">{w.lede}</p>
        {open && <UploadDialog clientId={client.id} />}
      </div>

      {kinds.length > 2 && (
        <FilterPills label={w.kindFilter} pills={kinds.map((k) => ({ label: label(k), href: href(k), count: counts.get(k) ?? 0, current: k === shown }))} />
      )}

      {empty ? (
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
        <div className="@container">
          <Card>
            <Table stack="2xl">
              <thead>
                <tr>
                  <th scope="col">{w.document}</th>
                  <th scope="col">{w.kind}</th>
                  <th scope="col">{w.added}</th>
                  <th scope="col">{w.family}</th>
                  <th scope="col"><span className="sr-only">{t.clients.field.actions}</span></th>
                </tr>
              </thead>
              <tbody>
                {uploads.map((d) => (
                  <tr key={d.id}>
                    <th scope="row">
                      <a href={`/documents/${d.id}/file`} target="_blank" rel="noopener" className="link link-hover">{d.title}</a>
                      <div className="flex items-center gap-1.5 font-normal text-secondary">
                        <span className="truncate">{d.fileName}</span>
                        <span aria-hidden>·</span>
                        <span className="whitespace-nowrap">{fileSize(d.sizeBytes)}</span>
                        <a href={`/documents/${d.id}/file?download=1`} className="btn btn-ghost btn-xs btn-square" aria-label={w.download(d.title)}>
                          <Download aria-hidden className="size-4" />
                        </a>
                      </div>
                    </th>
                    <td data-label={w.kind}>{terms.documentKind[d.kind]}</td>
                    <td data-label={w.added}>
                      <span className="whitespace-nowrap">{f.dateShort(d.uploadedOn)}</span>
                      {d.uploadedBy && <div className="text-secondary">{d.uploadedBy.name}</div>}
                    </td>
                    <td data-label={w.family}>
                      {open ? <ShareSwitch clientId={client.id} document={d} /> : <StateLabel text={d.familyCanSee ? w.shared : w.staffOnly} tone="muted" />}
                    </td>
                    <td className="whitespace-nowrap text-right">
                      {open && (
                        <span className="inline-flex gap-1">
                          <EditDocumentDialog clientId={client.id} document={d} />
                          <RemoveDocumentButton clientId={client.id} document={d} />
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {planRows.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">
                      <Link href={`/plans/${p.id}`} className="link link-hover">{p.title}</Link>
                      <div className="font-normal text-secondary">
                        {p.status === "superseded" ? w.replaced(p.version) : t.clients.field.version(p.version)}
                      </div>
                    </th>
                    <td data-label={w.kind}>{w.signedPlan}</td>
                    <td data-label={w.added}>
                      <span className="whitespace-nowrap">{p.finalOn ? f.dateShort(p.finalOn) : "—"}</span>
                      {p.bcba && <div className="text-secondary">{p.bcba.name}</div>}
                    </td>
                    <td data-label={w.family}>
                      <StateLabel text={p.status === "final" ? w.sharedOnceSigned : w.noLongerShown} tone="muted" />
                    </td>
                    <td />
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>
      )}

      <p className="max-w-prose text-sm text-secondary">
        {w.auditBefore} <Link href={`/settings/audit-log?client=${client.id}&days=90`} className="link">{w.auditLink}</Link>{w.auditAfter}
      </p>
    </div>
  );
}
