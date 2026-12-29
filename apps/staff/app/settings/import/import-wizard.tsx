"use client";
// PLAT-13 (D-73, D-174, D-176): an import in five steps. Choose what, upload the CSV, match its own columns to
// Tendline's, check every row, then import all of them or none. The file stays in the browser and goes to
// Tendline only to be checked, with the matches beside it each time; it is never kept, so no draft is kept either.
import { useEffect, useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge, Breadcrumb, Button, Heading, Label, NativeSelect, Table } from "@wizeworks/silicaui-react";
import {
  IMPORT_COLUMNS,
  IMPORT_KINDS,
  IMPORT_MAX_BYTES,
  IMPORT_REQUIRED,
  type ApiError,
  type ImportColumn,
  type ImportColumns,
  type ImportKind,
  type ImportMap,
  type ImportPreview,
  type ImportResult,
} from "@tendline/contracts";
import { wizardParts } from "@tendline/i18n";
import { FileDrop } from "@tendline/ui/file-drop";
import { askBeforeLeaving } from "@tendline/ui/leave-guard";
import { PageNote } from "@tendline/ui/page-note";
import { WizardCard, WizardDone, WizardFoot, WizardProblems, WizardReview, WizardSteps, WizardTitle } from "@tendline/ui/wizard-parts";
import { StateLabel } from "@/components/state-label";
import { useWords } from "@/components/lang";
import { BASE } from "@/lib/private-pay";

/** The cells that tell one row from another, for the rows table. */
const SUMMARY: Record<ImportKind, string[]> = {
  clients: ["first_name", "last_name", "uci"],
  contacts: ["client_uci", "name"],
  staff: ["name", "email"],
  authorizations: ["client_uci", "authorization_number"],
  customers: ["customer_name", "contact"],
};

/** The list each kind goes into, for the page after the import. */
// slop-ok: the page each kind lands on, addresses not words
const LIST: Record<ImportKind, string> = {
  clients: "/individuals",
  contacts: "/individuals",
  staff: "/staff",
  authorizations: "/authorizations",
  customers: `${BASE}/customers`,
};

/** A column's choice: a Tendline column, Do not import, or not chosen yet. */
type Pick = ImportColumn | "skip" | "";

const KIND = 0;
const FILE = 1;
const MATCH = 2;
const ROWS = 3;
const REVIEW = 4;

export function ImportWizard({ kind, title, settings, note, columns }: { kind: ImportKind; title: string; settings: string; note: string; columns: ReactNode }) {
  const { lang, t, terms } = useWords();
  const w = t.dataImport;
  const wp = wizardParts[lang];
  const router = useRouter();
  const kindId = useId();
  const steps = [w.steps.kind, w.steps.file, w.steps.match, w.steps.rows, w.steps.review];
  const [at, setAt] = useState(KIND);
  const [files, setFiles] = useState<File[]>([]);
  const [read, setRead] = useState<ImportColumns | null>(null);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [done, setDone] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState<"checking" | "saving" | null>(null);
  const [error, setError] = useState<string | null>(null);
  /**
   * Next was pressed on this step and found problems: Tendline's list, or (on Match columns) the matches,
   * which are checked again on every change from then on. null until then.
   */
  const [tried, setTried] = useState<{ step: number; list: string[] } | { step: number; matches: true } | null>(null);
  /** Change on the last step: that step's Next comes back to it. */
  const [returning, setReturning] = useState(false);
  const file = files[0] ?? null;
  const allowed: readonly ImportColumn[] = IMPORT_COLUMNS[kind];
  const required: readonly ImportColumn[] = IMPORT_REQUIRED[kind];

  // A chosen file is lost when the page goes; the browser asks first.
  useEffect(() => (file && !done ? askBeforeLeaving() : undefined), [file, done]);

  function go(step: number) {
    setTried(null);
    setError(null);
    setAt(step);
  }

  function change(step: number) {
    setReturning(true);
    go(step);
  }

  async function post(step: "columns" | "preview" | "save", body: { file: File; map?: ImportMap }): Promise<Response | null> {
    const form = new FormData();
    form.set("file", body.file);
    if (body.map) form.set("map", JSON.stringify(body.map));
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

  const mapOf = (): ImportMap => Object.fromEntries((read?.headers ?? []).map((h, i) => [h.header, picks[i] === "skip" || !picks[i] ? null : (picks[i] as ImportColumn)]));

  /** What stops the matches: a column with no pick, a Tendline column taken twice, a required one left empty. */
  const twice = (col: Pick) => !!col && col !== "skip" && picks.filter((p) => p === col).length > 1;
  const missing = required.filter((col) => !picks.includes(col));
  const unpicked = picks.filter((p) => p === "").length;
  const doubled = picks.filter(twice).length;

  async function nextFromFile() {
    if (!file) return setTried({ step: FILE, list: [w.noFile] });
    setBusy("checking");
    setError(null);
    const res = await post("columns", { file });
    setBusy(null);
    if (!res) return;
    if (!res.ok) return setError(await messageOf(res));
    const got = (await res.json()) as ImportColumns;
    const problems = [...got.fileProblems, ...(got.headers.length ? [] : [w.noColumns])];
    if (problems.length) return setTried({ step: FILE, list: problems });
    // A column already chosen for keeps that choice when the same file, or one like it, comes again.
    const before = new Map((read?.headers ?? []).map((h, i) => [h.header, picks[i] ?? ""]));
    setRead(got);
    setPicks(got.headers.map((h) => before.get(h.header) || (h.column ?? (h.how === "remembered" ? "skip" : ""))));
    setPreview(null);
    go(MATCH);
  }

  async function nextFromMatch() {
    if (!file || !read) return go(FILE);
    if (unpicked || doubled || missing.length) return setTried({ step: MATCH, matches: true });
    setBusy("checking");
    setError(null);
    const res = await post("preview", { file, map: mapOf() });
    setBusy(null);
    if (!res) return;
    if (!res.ok) return setError(await messageOf(res));
    const got = (await res.json()) as ImportPreview;
    if (got.fileProblems.length) return setTried({ step: MATCH, list: got.fileProblems });
    setPreview(got);
    const clean = !got.withProblems && got.rows.length > 0;
    go(returning && clean ? REVIEW : ROWS);
  }

  function nextFromRows() {
    if (!preview || preview.withProblems || !preview.rows.length) return setTried({ step: ROWS, list: [] });
    go(REVIEW);
  }

  async function save() {
    if (!file) return go(FILE);
    setBusy("saving");
    setError(null);
    const res = await post("save", { file, map: mapOf() });
    setBusy(null);
    if (!res) return;
    if (res.status === 201) {
      setDone((await res.json()) as ImportResult);
      setFiles([]);
    } else setError(await messageOf(res));
  }

  function again() {
    setDone(null);
    setFiles([]);
    setRead(null);
    setPicks([]);
    setPreview(null);
    setReturning(false);
    go(FILE);
  }

  const crumbs = (
    <Breadcrumb>
      <li><Link href="/settings">{settings}</Link></li>
      <li><span aria-current="page">{title}</span></li>
    </Breadcrumb>
  );

  if (done) {
    const n = done.added + done.updated;
    return (
      <div className="flex flex-col gap-page">
        <div className="flex flex-col gap-1.5">
          {crumbs}
          <Heading level={1} size={3}>{title}</Heading>
        </div>
        <WizardDone
          title={w.doneTitle(done.kind, n)}
          text={`${w.done(done.added, done.updated)} ${w.doneKept}`}
          actions={
            <>
              <Link href={LIST[done.kind]} className="btn btn-primary">{w.seeList[done.kind]}</Link>
              <Button type="button" onClick={again}>{w.another}</Button>
            </>
          }
        />
      </div>
    );
  }

  const busyLabel = busy === "saving" ? w.saving : w.checking;
  const nextButton = (label: string, onClick: () => void, primary = true) => (
    <Button type="button" color={primary ? "primary" : undefined} onClick={onClick} disabled={busy !== null}>
      {busy ? busyLabel : label}
    </Button>
  );
  const shown = tried && tried.step === at ? tried : null;
  const shownList = shown && "list" in shown ? shown.list : null;
  const checkMatches = !!shown && "matches" in shown;
  const problemList = (list: string[]) =>
    list.length ? (
      <ul className="list-disc ps-5">
        {list.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    ) : undefined;
  const errorNote = error && (
    <PageNote role="alert" color="error">
      <span>{error}</span>
    </PageNote>
  );

  let card: ReactNode = null;
  if (at === KIND) {
    card = (
      <WizardCard title={w.steps.kind} lede={w.kindLede} foot={<WizardFoot words={wp} next={nextButton(wp.next(w.steps.file), () => go(FILE))} />}>
        <div className="flex flex-col gap-1.5 sm:max-w-sm">
          <Label htmlFor={kindId}>{w.kinds}</Label>
          <NativeSelect id={kindId} value={kind} onChange={(e) => router.replace(e.target.value === "clients" ? "/settings/import" : `/settings/import?kind=${e.target.value}`)}>
            {IMPORT_KINDS.map((k) => (
              <option key={k} value={k}>{terms.importKind[k]}</option>
            ))}
          </NativeSelect>
        </div>
        <p className="max-w-prose text-secondary">{note}</p>
        {columns}
      </WizardCard>
    );
  } else if (at === FILE) {
    card = (
      <WizardCard title={w.steps.file} lede={w.fileLede} foot={<WizardFoot words={wp} onBack={() => go(KIND)} next={nextButton(wp.next(w.steps.match), nextFromFile)} />}>
        {shownList && (
          <WizardProblems count={shownList.length} words={wp}>
            {problemList(shownList)}
          </WizardProblems>
        )}
        {errorNote}
        <FileDrop
          lang={lang}
          accept=".csv,text/csv"
          multiple={false}
          maxSize={IMPORT_MAX_BYTES}
          value={files}
          onFilesChange={(next) => {
            const last = next.at(-1);
            setFiles(last ? [last] : []);
            setTried(null);
            setError(null);
          }}
          title={w.drop}
          hint={w.limits}
          disabled={busy !== null}
        />
        {busy && <p role="status" className="text-secondary">{w.checking}</p>}
      </WizardCard>
    );
  } else if (at === MATCH && read) {
    const matched = read.headers.filter((h) => h.how !== null).length;

    card = (
      <WizardCard title={w.steps.match} lede={w.matchLede(matched, read.headers.length)} foot={<WizardFoot words={wp} onBack={() => go(FILE)} next={nextButton(wp.next(w.steps.rows), nextFromMatch)} />}>
        {shownList && (
          <WizardProblems count={shownList.length} words={wp}>
            {problemList(shownList)}
          </WizardProblems>
        )}
        {/* A required column has no row of its own to mark, so the note names it. */}
        {checkMatches && (
          <WizardProblems count={unpicked + doubled + missing.length} words={wp}>
            {missing.length ? (
              <span className="flex flex-col gap-1">
                {problemList(missing.map(w.missing))}
                {unpicked + doubled > 0 && <span>{wp.fixesText}</span>}
              </span>
            ) : undefined}
          </WizardProblems>
        )}
        {errorNote}
        {unpicked > 0 && (
          <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
            <span className="text-sm text-secondary">{w.leaveOutHint}</span>
            <Button type="button" size="sm" className="max-sm:min-h-11" onClick={() => setPicks(picks.map((p) => p || "skip"))}>{w.leaveOutRest}</Button>
          </div>
        )}
        <Table size="sm" stack="xl">
          <thead>
            <tr>
              <th scope="col">{w.inFile}</th>
              <th scope="col">{w.firstValues}</th>
              <th scope="col">{w.goesInto}</th>
              <th scope="col">{w.state}</th>
            </tr>
          </thead>
          <tbody>
            {read.headers.map((h, i) => {
              const pick = picks[i] ?? "";
              const problem = checkMatches ? (pick === "" ? w.pickOne : twice(pick) ? w.twice(pick) : null) : null;
              const errorId = `match-${i}-error`;
              return (
                <tr key={h.header}>
                  <th scope="row" className="font-normal">{h.header}</th>
                  <td data-label={w.firstValues} className="text-secondary">{h.samples.length ? h.samples.join(", ") : w.empty}</td>
                  <td data-label={w.goesInto}>
                    <div className="flex flex-col gap-1">
                      <NativeSelect
                        aria-label={w.goesIntoFor(h.header)}
                        aria-invalid={problem ? true : undefined}
                        aria-describedby={problem ? errorId : undefined}
                        value={pick}
                        onChange={(e) => setPicks(picks.map((p, j) => (j === i ? (e.target.value as Pick) : p)))}
                      >
                        <option value="">{w.choose}</option>
                        <option value="skip">{w.doNotImport}</option>
                        {allowed.map((col) => (
                          <option key={col} value={col}>{required.includes(col) ? w.requiredOption(col) : col}</option>
                        ))}
                      </NativeSelect>
                      {problem && <span id={errorId} className="text-sm text-error">{problem}</span>}
                    </div>
                  </td>
                  <td data-label={w.state} className="whitespace-nowrap">
                    {pick === "" ? <StateLabel text={w.needsPick} tone="warning" /> : pick === "skip" ? <StateLabel text={w.leftOut} tone="muted" /> : <StateLabel text={w.matched} tone="ok" />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </WizardCard>
    );
  } else if (at === ROWS && preview) {
    const summaryIdx = SUMMARY[kind].map((c) => preview.columns.indexOf(c)).filter((i) => i >= 0);
    const blocked = preview.withProblems > 0 || !preview.rows.length;
    card = (
      <WizardCard title={w.steps.rows} lede={w.rowsLede} foot={<WizardFoot words={wp} onBack={() => go(MATCH)} next={nextButton(wp.next(w.steps.review), nextFromRows)} />}>
        {blocked ? (
          <WizardProblems count={preview.withProblems || 1} words={wp}>
            <span className="flex flex-col items-start gap-2.5">
              <span>{preview.rows.length ? `${w.withProblems(preview.withProblems, preview.rows.length)} ${w.rowsBlocked}` : w.noRows}</span>
              <span className="flex flex-wrap gap-2.5">
                <Button type="button" size="sm" onClick={() => go(FILE)}>{w.fixFile}</Button>
                <Button type="button" size="sm" onClick={() => go(MATCH)}>{w.fixMatches}</Button>
              </span>
            </span>
          </WizardProblems>
        ) : (
          <p role="status" className="text-secondary">{w.ready(preview.rows.length)}</p>
        )}
        {preview.rows.length > 0 && (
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
                  <th scope="row" className="font-normal">{summaryIdx.map((i) => r.cells[i]).filter(Boolean).join(", ") || w.empty}</th>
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
                      <StateLabel text={w.fine} tone="ok" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </WizardCard>
    );
  } else if (at === REVIEW && preview && read && file) {
    const updated = preview.rows.filter((r) => r.action === "update").length;
    const pairs = read.headers.map((h, i) => [h.header, picks[i]] as const);
    const into = pairs.filter(([, p]) => p && p !== "skip");
    const out = pairs.filter(([, p]) => p === "skip").map(([h]) => h);
    card = (
      <WizardCard
        title={w.steps.review}
        lede={w.reviewLede}
        foot={<WizardFoot words={wp} onBack={() => go(ROWS)} next={
              <Button type="button" color="primary" onClick={save} disabled={busy !== null}>
                {busy ? w.saving : w.importN(kind, preview.rows.length)}
              </Button>
            } />}
      >
        {errorNote}
        <WizardReview
          words={wp}
          go={{ onGo: change }}
          parts={[
            { title: w.steps.kind, step: KIND, rows: [[w.kinds, terms.importKind[kind]]] },
            { title: w.steps.file, step: FILE, rows: [[w.fileName, file.name], [w.rowCount, String(preview.rows.length)]] },
            {
              title: w.steps.match,
              step: MATCH,
              rows: [
                [
                  w.matchedList,
                  <ul key="in" className="flex flex-col gap-0.5">
                    {into.map(([h, col]) => (
                      <li key={h}>
                        {h} <span className="text-secondary">{w.into}</span> <span className="font-mono text-sm">{col}</span>
                      </li>
                    ))}
                  </ul>,
                ],
                [w.leftOutList, out.length ? out.join(", ") : w.none],
              ],
            },
            {
              title: w.steps.rows,
              step: ROWS,
              rows: [[w.toAdd, String(preview.rows.length - updated)], ...(kind === "staff" ? [[w.toUpdate, String(updated)] as const] : [])],
            },
          ]}
        />
      </WizardCard>
    );
  }
  // A later step is reached only through the steps before it, which fill what it shows, so no other case draws.

  return (
    <div className="flex flex-col gap-page">
      <div className="flex flex-col gap-1.5">
        {crumbs}
        <WizardTitle title={title} steps={steps} at={at} words={wp} />
      </div>
      <WizardSteps steps={steps} at={at} go={{ onGo: (i) => go(i) }} words={wp} />
      {card}
    </div>
  );
}
