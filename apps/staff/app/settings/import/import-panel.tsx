"use client";
// PLAT-13 (D-73): choose a CSV, see every row with its problems, then import
// all of them. A file with one problem imports nothing: it is fixed in the
// spreadsheet and chosen again. The file stays in the browser until sent and
// is never kept.
import { PageNote } from "@tendline/ui/page-note";
import { useState } from "react";
import Link from "next/link";
import { Badge, Button, Card, Heading, Table } from "@wizeworks/silicaui-react";
import { FileDrop } from "@tendline/ui/file-drop";
import { IMPORT_MAX_BYTES, type ApiError, type ImportKind, type ImportPreview, type ImportResult } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { BASE } from "@/lib/private-pay";

/** The cells that tell one row from another, for the preview table. */
const SUMMARY: Record<ImportKind, string[]> = {
  clients: ["first_name", "last_name", "uci"],
  contacts: ["client_uci", "name"],
  staff: ["name", "email"],
  authorizations: ["client_uci", "authorization_number"],
  customers: ["customer_name", "contact"],
};

export function ImportPanel({ kind }: { kind: ImportKind }) {
  const { lang, t } = useWords();
  const w = t.dataImport;
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState<"checking" | "saving" | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [done, setDone] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const file = files[0] ?? null;

  async function post(step: "preview" | "save", f: File): Promise<Response | null> {
    const form = new FormData();
    form.set("file", f);
    try {
      return await fetch(`/settings/import/check?kind=${kind}&step=${step}`, { method: "POST", body: form });
    } catch {
      setError(w.checkConnection);
      return null;
    }
  }

  async function messageOf(res: Response) {
    try {
      return ((await res.json()) as ApiError).error.message;
    } catch {
      return w.notFinished;
    }
  }

  async function pick(next: File[]) {
    const last = next.at(-1);
    setFiles(last ? [last] : []);
    setPreview(null);
    setDone(null);
    setError(null);
    if (!last) return;
    setBusy("checking");
    const res = await post("preview", last);
    setBusy(null);
    if (!res) return;
    if (res.ok) setPreview((await res.json()) as ImportPreview);
    else setError(await messageOf(res));
  }

  async function save() {
    if (!file) return;
    setBusy("saving");
    setError(null);
    const res = await post("save", file);
    setBusy(null);
    if (!res) return;
    if (res.status === 201) {
      setDone((await res.json()) as ImportResult);
      setPreview(null);
      setFiles([]);
    } else setError(await messageOf(res));
  }

  function again() {
    setDone(null);
    setPreview(null);
    setFiles([]);
    setError(null);
  }

  const summaryIdx = preview ? SUMMARY[kind].map((c) => preview.columns.indexOf(c)).filter((i) => i >= 0) : [];
  const ready = preview && !preview.fileProblems.length && preview.rows.length > 0 && preview.withProblems === 0;

  return (
    <section aria-labelledby="file-title" className="flex flex-col gap-3">
      <Heading level={2} size={5} id="file-title">{w.file}</Heading>

      {done ? (
        <PageNote color="success" role="status">
          <span>{w.done(done.added, done.updated)}</span>
          <span className="flex flex-wrap gap-2.5">
            <Button type="button" onClick={again}>{w.another}</Button>
            {/* The Customers list sent the reader here, so the way back is one step. */}
            {done.kind === "customers" && <Link href={`${BASE}/customers`} className="btn">{w.seeCustomers}</Link>}
          </span>
        </PageNote>
      ) : (
        <FileDrop
          lang={lang}
          accept=".csv,text/csv"
          multiple={false}
          maxSize={IMPORT_MAX_BYTES}
          value={files}
          onFilesChange={pick}
          title={w.drop}
          hint={w.limits}
          disabled={busy !== null}
        />
      )}

      {busy && (
        <p role="status" className="text-secondary">
          {busy === "checking" ? w.checking : w.saving}
        </p>
      )}

      {error && (
        <PageNote role="alert" color="error">
          <span>{error}</span>
        </PageNote>
      )}

      {preview && preview.fileProblems.length > 0 && (
        <PageNote role="alert" color="error">
          <div className="flex flex-col gap-1">
            <span className="font-semibold">{w.fileProblems}</span>
            <ul className="list-disc ps-5">
              {preview.fileProblems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        </PageNote>
      )}

      {preview && !preview.fileProblems.length && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className={preview.withProblems || !preview.rows.length ? "text-error" : "text-secondary"}>
              {!preview.rows.length ? w.noRows : preview.withProblems ? w.withProblems(preview.withProblems, preview.rows.length) : w.ready(preview.rows.length)}
            </p>
            {ready && (
              <Button type="button" color="primary" onClick={save} disabled={busy !== null}>
                {w.save}
              </Button>
            )}
          </div>
          {preview.rows.length > 0 && (
            <Card>
              <Table size="sm" stack="xl">
                <thead>
                  <tr>
                    <th scope="col" className="w-px">{w.line}</th>
                    <th scope="col">{w.row}</th>
                    <th scope="col">{w.does}</th>
                    <th scope="col">{w.problems}</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((r) => (
                    <tr key={r.line}>
                      <td data-label={w.line} className="w-px whitespace-nowrap tabular-nums">{r.line}</td>
                      <th scope="row" className="font-normal">{summaryIdx.map((i) => r.cells[i]).filter(Boolean).join(" · ") || "—"}</th>
                      <td data-label={w.does} className="whitespace-nowrap">
                        <Badge variant="soft" color={r.action === "update" ? "info" : undefined}>{r.action === "update" ? w.update : w.add}</Badge>
                      </td>
                      <td data-label={w.problems}>
                        {r.problems.length ? (
                          <ul className="flex flex-col gap-0.5 text-error">
                            {r.problems.map((p) => (
                              <li key={p}>{p}</li>
                            ))}
                          </ul>
                        ) : (
                          <Badge variant="soft" color="success">{w.fine}</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          )}
        </>
      )}
    </section>
  );
}
