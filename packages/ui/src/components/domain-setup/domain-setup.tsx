"use client";

import { useCallback, useEffect, useId, useRef, useState, useTransition, type ElementType, type FormEvent } from "react";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardBody,
  Collapse,
  CollapseContent,
  CollapseTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
  Fieldset,
  FieldsetLegend,
  Heading,
  RadioGroup,
  RadioOption,
  Table,
} from "@wizeworks/silicaui-react";
import type { DomainInput, DomainKind, DomainRecord, DomainSetupRow } from "@tendline/contracts";
import type { DomainSetupWords } from "@tendline/i18n";
import { AlertTriangle, Check, CircleCheck, Clock, Copy, Plus } from "../../icons.ts";
import { ConsequenceDialog, type ConsequenceLine } from "../consequence-dialog/consequence-dialog.tsx";
import { FieldMessage } from "../field-message/field-message.tsx";
import { domainStatus, type DomainTone } from "./status.ts";

// TEN-02, TEN-06: the guided way to connect a web address, for an agency's
// Owner on Settings: Domains and for an operator on the console's Tenant page.
// The table of addresses on top and the open address below it (D-25):
//   1. type the address and pick the app it opens (a dialog);
//   2. the records to add, each value with a Copy button;
//   3. where the DNS settings are at the common hosts;
//   4. "Send to IT" emails the same steps;
//   5. the status in plain words, checked every 30 seconds and on "Check now".
// Each app passes its own server actions, link and words.

export { domainStatus } from "./status.ts";

const AUTO_CHECK_MS = 30_000;

const ICON = { success: CircleCheck, info: Clock, warning: AlertTriangle } satisfies Record<DomainTone, unknown>;
const INK: Record<DomainTone, string> = { success: "text-success", info: "text-info", warning: "text-warning" }; // slop-ok: CSS classes for each tone, not words

export interface DomainManagerProps {
  words: DomainSetupWords;
  /** What each kind of address opens, in the reader's words (terms().domainKind). */
  kindNames: Record<DomainKind, string>;
  /** The kinds offered when adding. */
  kinds: readonly DomainKind[];
  domains: DomainSetupRow[];
  /** Owner (staff app) or platform admin (console). Others read only. */
  canEdit: boolean;
  /** The open address, from the page's address (?domain=). */
  selected: string | null;
  /** The app's link (next/link), so opening an address is a client-side move. */
  link?: ElementType;
  hrefFor: (id: string | null) => string;
  /** A moment on the reader's clock. */
  formatTime: (iso: string) => string;
  add: (input: DomainInput) => Promise<{ error: string } | { id: string }>;
  check: (id: string, manual: boolean) => Promise<DomainSetupRow | { error: string }>;
  sendToIt: (id: string, email: string) => Promise<string | null>;
  remove: (id: string) => Promise<string | null>;
  /** Staff app: an address Tendline made has no Remove; only a platform admin takes it away. */
  keepTendlineAddresses?: boolean;
  /** Console only: make an address the app's main one. */
  makeMain?: (id: string) => Promise<string | null>;
  /** After a change: open this address (or none) and read the page again. */
  onChanged: (selected: string | null) => void;
}

function StatusBadge({ row, w }: { row: DomainSetupRow; w: DomainSetupWords }) {
  const s = domainStatus(row, w);
  const Icon = ICON[s.tone];
  return (
    <Badge color={s.tone} variant="soft" className="shrink-0 whitespace-nowrap">
      <Icon aria-hidden />
      {s.badge}
    </Badge>
  );
}

export function DomainManager(p: DomainManagerProps) {
  const { words: w } = p;
  const LinkAs = p.link ?? "a";
  // A check's answer, newer than the page's own data until the page is read again.
  const [fresh, setFresh] = useState<Record<string, DomainSetupRow>>({});
  const latest = (d: DomainSetupRow) => {
    const f = fresh[d.id];
    return f && (f.checkedAt ?? "") >= (d.checkedAt ?? "") ? f : d;
  };
  const rows = p.domains.map(latest);
  const open = rows.find((d) => d.id === p.selected) ?? null;
  const keep = useCallback((row: DomainSetupRow) => setFresh((x) => ({ ...x, [row.id]: row })), []);

  return (
    <div className="flex flex-col gap-4">
      {p.canEdit ? (
        <div>
          <AddDialog {...p} />
        </div>
      ) : (
        <p className="text-sm text-secondary">{w.readOnly}</p>
      )}
      {rows.length ? (
        <Card>
          <Table size="sm" stack="xl">
            <caption className="sr-only">{w.caption}</caption>
            <thead>
              <tr>
                <th scope="col">{w.address}</th>
                <th scope="col">{w.opens}</th>
                <th scope="col">{w.status}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id} className="row-link-host" aria-current={d.id === p.selected ? "true" : undefined}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-wrap items-center gap-2">
                      <LinkAs href={p.hrefFor(d.id)} {...(p.link ? { scroll: false } : {})} className="row-link link link-hover font-mono text-sm break-all">
                        {d.host}
                      </LinkAs>
                      {d.isPrimary && rows.filter((x) => x.kind === d.kind).length > 1 && (
                        <Badge size="sm" variant="soft">
                          {w.main}
                        </Badge>
                      )}
                    </span>
                  </th>
                  <td data-label={w.opens}>{p.kindNames[d.kind]}</td>
                  <td>
                    <StatusBadge row={d} w={w} />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : (
        <p className="text-secondary">{w.none}</p>
      )}
      {open && <DomainPanel key={open.id} {...p} row={open} others={rows.filter((x) => x.id !== open.id)} keep={keep} />}
    </div>
  );
}

/** Step 1: the address and the app it opens. */
function AddDialog(p: DomainManagerProps) {
  const w = p.words;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const id = useId();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const input: DomainInput = {
      host: String(form.get("host") ?? "")
        .trim()
        .toLowerCase(),
      kind: String(form.get("kind")) as DomainKind,
    };
    start(async () => {
      const res = await p.add(input);
      if ("error" in res) return setError(res.error);
      setOpen(false);
      p.onChanged(res.id);
    });
  };
  return (
    <Dialog
        disablePointerDismissal
        open={open}
      onOpenChange={(next) => {
        if (!pending) setOpen(next);
        if (next) setError(null);
      }}
    >
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        {w.add}
      </Button>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{w.addTitle}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{w.addLede}</DialogDescription>
        <form onSubmit={submit} className="mt-4 flex flex-col gap-4" noValidate>
          <Field {...(error ? { status: "error" as const } : {})}>
            <FieldLabel>{w.hostLabel}</FieldLabel>
            <FieldControl
              name="host"
              required
              maxLength={253}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              inputMode="url"
              className="font-mono"
              aria-invalid={Boolean(error)}
              onInput={() => error && setError(null)}
            />
            <FieldDescription>{w.hostHint}</FieldDescription>
            <FieldMessage>{error}</FieldMessage>
          </Field>
          <Fieldset>
            <FieldsetLegend id={`${id}-kind`}>{w.kindLabel}</FieldsetLegend>
            <RadioGroup name="kind" defaultValue={p.kinds[0] ?? "app"} color="primary" aria-labelledby={`${id}-kind`} className="flex flex-col gap-2">
              {p.kinds.map((k) => (
                <RadioOption key={k} value={k}>
                  <span className="flex flex-col">
                    <span>{p.kindNames[k]}</span>
                    <span className="text-sm text-secondary">{w.kindHelp[k]}</span>
                  </span>
                </RadioOption>
              ))}
            </RadioGroup>
          </Fieldset>
          <DialogFooter>
            <DialogClose>
              <Button type="button" variant="ghost" color="neutral" disabled={pending}>
                {w.cancel}
              </Button>
            </DialogClose>
            <Button type="submit" color="primary" loading={pending}>
              {pending ? w.adding : w.add}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** A value with its Copy button. The button says "Copied" for 2 seconds. */
function CopyValue({ value, label, w }: { value: string; label: string; w: DomainSetupWords }) {
  const [said, setSaid] = useState<"copied" | "failed" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setSaid("copied");
    } catch {
      setSaid("failed");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaid(null), 2000);
  };
  return (
    <span className="flex flex-col gap-1">
      <span className="flex items-start gap-2">
        <code className="min-w-0 flex-1 rounded-field bg-base-200 px-2 py-1.5 font-mono text-sm break-all select-all">{value}</code>
        <Button size="sm" onClick={copy} aria-label={`${w.copy}: ${label}`}>
          {said === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
          {said === "copied" ? w.copied : w.copy}
        </Button>
      </span>
      <span role="status" className="text-sm text-error">
        {said === "failed" ? w.copyFailed : ""}
      </span>
    </span>
  );
}

/** Step 2: each record as its own block, so a phone reads it top to bottom. */
function RecordList({ records, w }: { records: DomainRecord[]; w: DomainSetupWords }) {
  return (
    <ol className="flex flex-col gap-3">
      {records.map((r) => (
        <li key={r.purpose}>
          <Card>
            <CardBody className="gap-3 p-3">
              <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <Badge variant="soft" className="font-mono">
                  {r.type}
                </Badge>
                <span className="text-sm text-secondary">{w.purpose[r.purpose]}</span>
              </span>
              <span className="grid gap-3 @lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <span className="flex flex-col gap-1">
                  <span className="text-sm font-semibold">{w.name}</span>
                  <CopyValue value={r.name} label={`${r.type} ${w.name}`} w={w} />
                  {r.name !== r.fqdn && <span className="text-sm text-secondary break-all">{w.fullName(r.fqdn)}</span>}
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-sm font-semibold">{w.value}</span>
                  <CopyValue value={r.value} label={`${r.type} ${w.value}`} w={w} />
                </span>
              </span>
            </CardBody>
          </Card>
        </li>
      ))}
    </ol>
  );
}

function DomainPanel(
  p: DomainManagerProps & {
    row: DomainSetupRow;
    others: DomainSetupRow[];
    keep: (row: DomainSetupRow) => void;
  },
) {
  const { words: w, row } = p;
  const s = domainStatus(row, w);
  const [checking, startCheck] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const waiting = row.state !== "connected" && row.records.length > 0;
  const { check, keep, onChanged, canEdit } = p;

  const run = useCallback(
    async (manual: boolean) => {
      const res = await check(row.id, manual);
      if ("error" in res) {
        if (manual) setError(res.error);
        return;
      }
      setError(null);
      keep(res);
      if (res.state === "connected") onChanged(res.id);
    },
    [check, keep, onChanged, row.id],
  );

  // Checked by itself while the page is open and in view.
  useEffect(() => {
    if (!waiting || !canEdit) return;
    const tick = () => {
      if (document.visibilityState === "visible") void run(false);
    };
    tick();
    const t = setInterval(tick, AUTO_CHECK_MS);
    return () => clearInterval(t);
  }, [waiting, canEdit, run]);

  const Icon = ICON[s.tone];
  return (
    <section aria-labelledby={`domain-${row.id}`} className="@container flex flex-col gap-5 border-t border-base-300 pt-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <Heading level={3} size={5} id={`domain-${row.id}`} className="font-mono break-all">
            {row.host}
          </Heading>
          <span className="text-sm text-secondary">{p.kindNames[row.kind]}</span>
        </div>
        {canEdit && !(p.keepTendlineAddresses && row.byTendline) && <PanelActions {...p} />}
      </div>

      {/* Step 5: the status, read out when it changes. */}
      <div className="flex flex-col gap-2" role="status" aria-live="polite">
        <span className="flex items-start gap-2 font-semibold">
          <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${INK[s.tone]}`} />
          {s.line}
        </span>
        {s.fixes.map((f) => (
          <p key={f} className="text-sm">
            {f}
          </p>
        ))}
        {row.records.length === 0 && row.state === "connected" && <p className="text-sm text-secondary">{w.ourAddress}</p>}
      </div>
      {waiting && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {canEdit && (
            <Button size="sm" loading={checking} onClick={() => startCheck(() => run(true))}>
              {checking ? w.checking : w.checkNow}
            </Button>
          )}
          <span className="text-sm text-secondary">
            {row.checkedAt ? w.lastChecked(p.formatTime(row.checkedAt)) : w.notChecked} {canEdit ? w.autoCheck : ""}
          </span>
        </div>
      )}
      {error && (
        <Alert color="error" variant="soft" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {row.records.length > 0 && (
        <div className="flex flex-col gap-3">
          <Heading level={4} size={6}>
            {w.recordsTitle}
          </Heading>
          <p className="text-sm">{w.recordsLede(row.records.length)}</p>
          <RecordList records={row.records} w={w} />
        </div>
      )}

      {row.records.length > 0 && row.state !== "connected" && (
        <div className="flex flex-col gap-2">
          <Heading level={4} size={6}>
            {w.hostsTitle}
          </Heading>
          <p className="text-sm text-secondary">{w.hostsLede}</p>
          <div className="flex flex-col">
            {w.hosts.map((h) => (
              <Collapse key={h.name} name="dns-hosts" ghost>
                <CollapseTitle className="font-semibold">{h.name}</CollapseTitle>
                <CollapseContent>
                  <p className="text-sm">{h.text}</p>
                </CollapseContent>
              </Collapse>
            ))}
          </div>
        </div>
      )}

      {canEdit && row.records.length > 0 && row.state !== "connected" && <SendToIt {...p} />}
    </section>
  );
}

/** Step 4: the same steps by email, to whoever looks after the address. */
function SendToIt(p: DomainManagerProps & { row: DomainSetupRow }) {
  const w = p.words;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const email = String(new FormData(form).get("email") ?? "").trim();
    start(async () => {
      const refused = await p.sendToIt(p.row.id, email);
      setError(refused);
      setSent(refused ? null : email);
      if (!refused) form.reset();
    });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2" noValidate>
      <Heading level={4} size={6}>
        {w.sendTitle}
      </Heading>
      <p className="text-sm text-secondary">{w.sendLede}</p>
      <div className="flex flex-col gap-2 @md:flex-row @md:items-start">
        <Field className="min-w-0 @md:max-w-sm @md:flex-1" {...(error ? { status: "error" as const } : {})}>
          <FieldLabel>{w.emailLabel}</FieldLabel>
          <FieldControl
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="off"
            aria-invalid={Boolean(error)}
            onInput={() => error && setError(null)}
          />
          <FieldMessage>{error}</FieldMessage>
        </Field>
        <Button type="submit" loading={pending} className="@md:mt-7">
          {pending ? w.sending : w.send}
        </Button>
      </div>
      <p role="status" className="text-sm text-success">
        {sent ? w.sent(sent) : ""}
      </p>
    </form>
  );
}

/** Make main (console) and Remove, which asks first and says what stops working. */
function PanelActions(p: DomainManagerProps & { row: DomainSetupRow; others: DomainSetupRow[] }) {
  const { words: w, row } = p;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [mainError, setMainError] = useState<string | null>(null);
  const connected = row.state === "connected";
  const lines: ConsequenceLine[] = [
    connected ? { tone: "main", ...w.removeStops } : { tone: "none", ...w.removeNotYet },
    ...(row.isPrimary && p.others.some((x) => x.kind === row.kind) ? [{ tone: "main" as const, ...w.removeMainMoves }] : []),
    { tone: "none", ...w.removeNothingElse },
  ];
  const makeMain = p.makeMain;
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        {makeMain && connected && !row.isPrimary && (
          <Button
            size="sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const refused = await makeMain(row.id);
                setMainError(refused);
                if (!refused) p.onChanged(row.id);
              })
            }
          >
            {w.makeMain}
          </Button>
        )}
        <Button
          size="sm"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          {w.remove}
        </Button>
      </div>
      {mainError && (
        <p role="alert" className="max-w-xs text-end text-sm text-error">
          {mainError}
        </p>
      )}
      <ConsequenceDialog
        open={open}
        onOpenChange={setOpen}
        title={w.removeTitle(row.host)}
        lines={lines}
        error={error}
        confirmLabel={w.removeConfirm}
        pendingLabel={w.removing}
        cancelLabel={w.keep}
        loadingLabel=""
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const refused = await p.remove(row.id);
            if (refused) return setError(refused);
            setOpen(false);
            p.onChanged(null);
          })
        }
      />
    </div>
  );
}
