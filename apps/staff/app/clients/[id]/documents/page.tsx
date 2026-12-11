import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { DOCUMENT_KINDS, type DocumentKind } from "@tendline/contracts";
import { Download, FileText } from "@tendline/ui/icons";
import { FilterPills } from "@/components/filter-pills";
import { StateLabel } from "@/components/state-label";
import { fileSize, formatShortDay } from "@/lib/format";
import { words } from "@/lib/words";
import { getClient, getClientPlans, getDocuments } from "../../data";
import { EditDocumentDialog, RemoveDocumentButton, ShareSwitch, UploadDialog } from "./document-dialogs";
import { rights } from "@/lib/rights";

export const metadata: Metadata = { title: "Client documents" };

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
  const label = (k: Shown) => (k === "all" ? "All" : k === "plan" ? "Signed plans" : words.documentKind[k]);
  const href = (k: Shown) => (k === "all" ? `/clients/${client.id}/documents` : `/clients/${client.id}/documents?kind=${k}`);

  const uploads = shown === "all" ? list.items : shown === "plan" ? [] : list.items.filter((d) => d.kind === shown);
  const planRows = shown === "all" || shown === "plan" ? signed : [];
  const empty = uploads.length === 0 && planRows.length === 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-secondary">Consents, letters from the Regional Center, assessments and reports. The family sees only what you share.</p>
        {open && <UploadDialog clientId={client.id} />}
      </div>

      {kinds.length > 2 && (
        <FilterPills label="Kind of document" pills={kinds.map((k) => ({ label: label(k), href: href(k), count: counts.get(k) ?? 0, current: k === shown }))} />
      )}

      {empty ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<FileText aria-hidden />}
              title="No documents yet"
              description={open ? "Upload the signed consent first. PDFs and photos up to 20 MB." : live ? "Documents show here once the office uploads them." : "Nothing was uploaded while the client was served."}
            />
          </CardBody>
        </Card>
      ) : (
        <div className="@container">
          <Card>
            <Table stack="2xl">
              <thead>
                <tr>
                  <th scope="col">Document</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Added</th>
                  <th scope="col">Family</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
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
                        <a href={`/documents/${d.id}/file?download=1`} className="btn btn-ghost btn-xs btn-square" aria-label={`Download ${d.title}`}>
                          <Download aria-hidden className="size-4" />
                        </a>
                      </div>
                    </th>
                    <td data-label="Kind">{words.documentKind[d.kind]}</td>
                    <td data-label="Added">
                      <span className="whitespace-nowrap">{formatShortDay(d.uploadedOn)}</span>
                      {d.uploadedBy && <div className="text-secondary">{d.uploadedBy.name}</div>}
                    </td>
                    <td data-label="Family">
                      {open ? <ShareSwitch clientId={client.id} document={d} /> : <StateLabel text={d.familyCanSee ? "Shared" : "Staff only"} tone="muted" />}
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
                        Version {p.version}{p.status === "superseded" ? ", replaced by a newer version" : ""}
                      </div>
                    </th>
                    <td data-label="Kind">Signed plan</td>
                    <td data-label="Added">
                      <span className="whitespace-nowrap">{p.finalOn ? formatShortDay(p.finalOn) : "—"}</span>
                      {p.bcba && <div className="text-secondary">{p.bcba.name}</div>}
                    </td>
                    <td data-label="Family">
                      <StateLabel text={p.status === "final" ? "Shared once signed" : "No longer shown"} tone="muted" />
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
        Every open and every share is in the <Link href={`/settings/audit-log?client=${client.id}&days=90`} className="link">audit log</Link>. A removed document leaves this list, but the file is kept for the retention period.
      </p>
    </div>
  );
}
