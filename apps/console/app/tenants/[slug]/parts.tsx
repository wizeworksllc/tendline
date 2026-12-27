"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useActionState, useEffect, useRef, useState, useId } from "react";
import { Badge, Button, Switch } from "@wizeworks/silicaui-react";
import type { TenantDetail, TenantFlag } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import { AlertTriangle } from "@tendline/ui/icons";
import { ConsequenceDialog, type ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { MoreMenu } from "@tendline/ui/more-menu";
import { askFor, editTenant, goLive, inviteOwner, setFlag } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { initialFormState } from "@/lib/form-state";
import { guardAction } from "@tendline/ui/app-updated";

const w = consoleWords.tenant;

/** TEN-07: the agency's first Owner. They get an email with a link to set a password. */
export function InviteOwnerDialog({ tenant }: { tenant: TenantDetail }) {
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{tenant.owners ? w.inviteAnother : w.inviteFirst}</Button>}
      title={w.inviteOwner}
      subject={tenant.name}
      description="They get an email with a link to set a password on the agency's staff app. The Owner then invites everyone else."
      action={inviteOwner.bind(null, tenant.id)}
      submitLabel={w.sendInvite}
    >
      {(v) => (
        <>
          <TextField label="Name" name="name" required maxLength={120} defaultValue={v?.name} />
          <TextField label="Work email" name="email" type="email" required maxLength={254} defaultValue={v?.email} />
        </>
      )}
    </FormDialog>
  );
}

/** TEN-06: the agency's name and contract plan. */
export function EditTenantDialog({ tenant }: { tenant: TenantDetail }) {
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.edit}</Button>}
      title={w.editTitle}
      subject={tenant.name}
      action={editTenant.bind(null, tenant.id)}
      submitLabel={w.save}
    >
      {(v) => (
        <>
          <TextField label="Agency name" name="name" required maxLength={120} defaultValue={v?.name ?? tenant.name} />
          <TextField label="Plan" name="plan" optional maxLength={80} defaultValue={v?.plan ?? tenant.plan} hint="As written in the signed contract, for example Option A." />
        </>
      )}
    </FormDialog>
  );
}

/**
 * TEN-06: a suspension or a resume waits for a second operator, with a reason for the record. It is rare and
 * tenant-wide, so the record's More menu opens it (D-131); nothing changes until a second platform admin approves.
 */
export function AskDialog({ tenant, kind, open, onOpenChange }: { tenant: TenantDetail; kind: "suspend" | "resume"; open: boolean; onOpenChange: (open: boolean) => void }) {
  const suspend = kind === "suspend";
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={suspend ? w.askSuspend : w.askResume}
      subject={tenant.name}
      description={
        suspend
          ? "Nothing happens yet. A second platform admin approves it, then everyone at the agency is signed out. Data is kept."
          : "Nothing happens yet. A second platform admin approves it, then sign-in opens again."
      }
      action={askFor}
      submitLabel={w.askFor}
    >
      {(v) => (
        <>
          <input type="hidden" name="tenantId" value={tenant.id} />
          <input type="hidden" name="kind" value={kind} />
          <TextAreaField label="Why" name="reason" required maxLength={500} defaultValue={v?.reason} hint="At least 10 characters. The second operator and the audit log see it." />
        </>
      )}
    </FormDialog>
  );
}

/** D-131: the tenant record's More menu, last in its header: Suspend… or Resume…, each asking a second operator. */
export function TenantMore({ tenant }: { tenant: TenantDetail }) {
  const [open, setOpen] = useState(false);
  const kind = tenant.status === "active" ? "suspend" : "resume";
  return (
    <>
      <MoreMenu label={consoleWords.more} items={[{ label: kind === "suspend" ? w.suspend : w.resume, onSelect: () => setOpen(true), danger: kind === "suspend" }]} />
      <AskDialog tenant={tenant} kind={kind} open={open} onOpenChange={setOpen} />
    </>
  );
}

/**
 * TEN-08: one add-on, saved as soon as it changes (components.md: Switch).
 * Turning one on is instant; turning one off takes something away, so it asks
 * first and lists what stops (ConsequenceDialog). A switch for something not
 * built yet stays off and disabled, with a badge saying so.
 */
export function FlagSwitch({
  tenantId,
  agency,
  flag,
  on,
  disabled,
  noProvider,
  notBuilt,
}: {
  tenantId: string;
  agency: string;
  flag: TenantFlag;
  on: boolean;
  disabled: boolean;
  noProvider: boolean;
  notBuilt: boolean;
}) {
  const [state, action, pending] = useActionState(guardAction(setFlag.bind(null, tenantId, flag)), initialFormState);
  const form = useRef<HTMLFormElement>(null);
  const value = useRef<HTMLInputElement>(null);
  const [checked, setChecked] = useState(on && !notBuilt);
  const [asking, setAsking] = useState(false);
  useEffect(() => setChecked(on && !notBuilt), [on, notBuilt, state]);
  const words = consoleWords.tenantFlag[flag];
  // The switch is a span with role="switch", so the label around it does not name it: the ids do.
  const id = useId();
  const save = (next: boolean) => {
    setChecked(next);
    value.current!.value = String(next);
    form.current!.requestSubmit();
  };
  const lines: ConsequenceLine[] = [
    ...consoleWords.flagOff[flag].map((l, i) => ({ tone: i === 0 ? ("main" as const) : ("none" as const), ...l })),
  ];
  return (
    <form ref={form} action={action} className="flex flex-col gap-2 border-t border-base-300 py-3 first:border-t-0 first:pt-0">
      <input ref={value} type="hidden" name="on" defaultValue={String(on)} />
      <label className={`flex min-h-10 items-start justify-between gap-4 ${notBuilt ? "" : "cursor-pointer"}`}>
        <span className="flex flex-col gap-0.5">
          <span id={`${id}-name`} className="flex flex-wrap items-center gap-2 font-semibold">
            {words.label}
            {notBuilt && <Badge size="sm" variant="soft" color="neutral">{consoleWords.notBuilt}</Badge>}
          </span>
          <span id={`${id}-about`} className="text-sm text-secondary">
            {words.about}
            {notBuilt && <> {consoleWords.notBuiltWhy}</>}
          </span>
          {noProvider && !notBuilt && (
            <span className="flex items-start gap-1.5 text-sm text-secondary">
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
              {consoleWords.noProvider}
            </span>
          )}
        </span>
        <Switch
          color="primary"
          aria-labelledby={`${id}-name`}
          aria-describedby={`${id}-about`}
          checked={checked}
          disabled={pending || disabled || notBuilt}
          onCheckedChange={(next) => (next ? save(true) : setAsking(true))}
        />
      </label>
      {state.error && <PageNote role="alert" color="error">{state.error}</PageNote>}
      <ConsequenceDialog
        open={asking}
        onOpenChange={setAsking}
        title={consoleWords.flagOffTitle(words.label, agency)}
        lines={lines}
        error={null}
        confirmLabel={consoleWords.flagOffConfirm}
        pendingLabel={consoleWords.flagOffPending}
        cancelLabel={consoleWords.flagOffKeep}
        loadingLabel=""
        pending={pending}
        onConfirm={() => {
          setAsking(false);
          save(false);
        }}
      />
    </form>
  );
}

/** TEN-07: the last step of setup. The API refuses until there is a staff app address and an Owner. */
export function GoLiveButton({ tenant, ready }: { tenant: TenantDetail; ready: boolean }) {
  return (
    <ConfirmButton
      trigger={(open) => <Button color="primary" onClick={open}>{w.goLive}</Button>}
      title={`Take ${tenant.name} live?`}
      lines={[
        { tone: "main", result: "Staff can sign in", detail: "On the agency's own addresses, with two-step sign-in." },
        ...(ready ? [] : [{ tone: "resolve" as const, result: "Setup is not finished", detail: "It needs a staff app address and a first Owner. The steps above say which is missing." }]),
        { tone: "none", result: "Suspending later needs a second operator", detail: "Going live is the last step you can take alone." },
      ]}
      confirmLabel="Go live"
      pendingLabel="Going live…"
      cancelLabel="Not yet"
      run={() => goLive(tenant.id)}
    />
  );
}
