"use client";

import { useActionState, useEffect, useRef, useState, useTransition, useId } from "react";
import { Alert, Button, Switch } from "@wizeworks/silicaui-react";
import { DOMAIN_KINDS, type TenantDetail, type TenantDomainRow, type TenantFlag } from "@tendline/contracts";
import { consoleWords, terms } from "@tendline/i18n";
import { Plus } from "@tendline/ui/icons";
import { addDomain, askFor, checkDomain, editTenant, goLive, inviteOwner, makePrimary, removeDomain, setFlag } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { ChoiceField, FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { initialFormState } from "@/lib/form-state";

const KINDS = Object.fromEntries(DOMAIN_KINDS.map((k) => [k, terms("en").domainKind[k]]));

/** TEN-07: an address the agency's apps answer on. A .localhost address is ready at once; any other waits for its DNS record. */
export function AddDomainDialog({ tenant, first }: { tenant: TenantDetail; first: boolean }) {
  return (
    <FormDialog
      trigger={
        <Button size="sm">
          <Plus aria-hidden />
          Add domain
        </Button>
      }
      title={`Add a domain to ${tenant.name}`}
      description="The address answers as soon as its DNS record points at Tendline. Nothing is deployed."
      action={addDomain.bind(null, tenant.id)}
      submitLabel="Add domain"
    >
      {(v) => (
        <>
          <TextField label="Domain" name="host" required mono maxLength={253} defaultValue={v?.host} hint="Without https://, for example app.agency.com." />
          <ChoiceField label="App" name="kind" options={KINDS} defaultValue={v?.kind ?? (first ? "app" : "portal")} />
        </>
      )}
    </FormDialog>
  );
}

/** TEN-07: the agency's first Owner. They get an email with a link to set a password. */
export function InviteOwnerDialog({ tenant }: { tenant: TenantDetail }) {
  return (
    <FormDialog
      trigger={<Button size="sm">{tenant.owners ? "Invite another Owner" : "Invite the first Owner"}</Button>}
      title={`Invite an Owner to ${tenant.name}`}
      description="They get an email with a link to set a password on the agency's staff app. The Owner then invites everyone else."
      action={inviteOwner.bind(null, tenant.id)}
      submitLabel="Send invite"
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
      trigger={<Button size="sm" variant="ghost">Edit</Button>}
      title={`Edit ${tenant.name}`}
      action={editTenant.bind(null, tenant.id)}
      submitLabel="Save"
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

/** TEN-06: a suspension or a resume waits for a second operator, with a reason for the record. */
export function AskDialog({ tenant, kind }: { tenant: TenantDetail; kind: "suspend" | "resume" }) {
  const suspend = kind === "suspend";
  return (
    <FormDialog
      trigger={<Button size="sm">{suspend ? "Suspend…" : "Resume…"}</Button>}
      title={suspend ? `Ask to suspend ${tenant.name}` : `Ask to resume ${tenant.name}`}
      description={
        suspend
          ? "Nothing happens yet. A second platform admin approves it, then everyone at the agency is signed out. Data is kept."
          : "Nothing happens yet. A second platform admin approves it, then sign-in opens again."
      }
      action={askFor}
      submitLabel="Ask for approval"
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

/** TEN-08: one add-on, saved as soon as it changes (components.md: Switch). */
export function FlagSwitch({ tenantId, flag, on, disabled, noProvider }: { tenantId: string; flag: TenantFlag; on: boolean; disabled: boolean; noProvider: boolean }) {
  const [state, action, pending] = useActionState(setFlag.bind(null, tenantId, flag), initialFormState);
  const form = useRef<HTMLFormElement>(null);
  const value = useRef<HTMLInputElement>(null);
  const [checked, setChecked] = useState(on);
  useEffect(() => setChecked(on), [on, state]);
  const words = consoleWords.tenantFlag[flag];
  // The switch is a span with role="switch", so the label around it does not name it: the ids do.
  const id = useId();
  return (
    <form ref={form} action={action} className="flex flex-col gap-2 border-t border-base-300 py-3 first:border-t-0 first:pt-0">
      <input ref={value} type="hidden" name="on" defaultValue={String(on)} />
      <label className="flex min-h-10 cursor-pointer items-start justify-between gap-4">
        <span className="flex flex-col gap-0.5">
          <span id={`${id}-name`} className="font-semibold">{words.label}</span>
          <span id={`${id}-about`} className="text-sm text-secondary">{words.about}</span>
        </span>
        <Switch
          color="primary"
          aria-labelledby={`${id}-name`}
          aria-describedby={`${id}-about`}
          checked={checked}
          disabled={pending || disabled}
          onCheckedChange={(next) => {
            setChecked(next);
            value.current!.value = String(next);
            form.current!.requestSubmit();
          }}
        />
      </label>
      {noProvider && (
        <Alert color="warning" variant="soft">{consoleWords.noProvider[flag as keyof typeof consoleWords.noProvider]}</Alert>
      )}
      {state.error && <Alert role="alert" color="error" variant="soft">{state.error}</Alert>}
    </form>
  );
}

/** One domain's buttons: check its DNS, make it the app's main address, or take it away. */
export function DomainActions({ domain, canEdit }: { domain: TenantDomainRow; canEdit: boolean }) {
  const [pending, start] = useTransition();
  const [said, setSaid] = useState<string | null>(null);
  if (!canEdit) return null;
  const run = (fn: () => Promise<string | null>) => start(async () => setSaid(await fn()));
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex justify-end gap-1">
        {!domain.verifiedAt && (
          <Button size="sm" variant="ghost" loading={pending} onClick={() => run(() => checkDomain(domain.id))}>Check DNS</Button>
        )}
        {!domain.isPrimary && (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => makePrimary(domain.id))}>Make main</Button>
        )}
        <ConfirmButton
          trigger={(open) => <Button size="sm" variant="ghost" color="error" onClick={open} aria-label={`Remove ${domain.host}…`}>Remove…</Button>}
          title={`Remove ${domain.host}?`}
          lines={[
            { tone: "main", result: "The address stops answering", detail: "Anyone using it sees an unknown address page." },
            { tone: "none", result: "Nothing else changes", detail: "The agency's other addresses and records stay as they are." },
          ]}
          confirmLabel="Remove domain"
          pendingLabel="Removing…"
          cancelLabel="Keep it"
          run={() => removeDomain(domain.id)}
        />
      </div>
      {said && <p role="alert" className="max-w-xs text-end text-sm text-error">{said}</p>}
    </div>
  );
}

/** TEN-07: the last step of setup. The API refuses until there is a staff app address and an Owner. */
export function GoLiveButton({ tenant, ready }: { tenant: TenantDetail; ready: boolean }) {
  return (
    <ConfirmButton
      trigger={(open) => <Button color="primary" onClick={open}>Go live…</Button>}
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
