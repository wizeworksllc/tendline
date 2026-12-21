"use client";

import { useState, useTransition } from "react";
import { Alert, Button, Fieldset, FieldsetLegend, List, ListRow, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { ClientService, ServiceGap, VendorService } from "@tendline/contracts";
import { AlertTriangle } from "@tendline/ui/icons";
import { ConfirmButton } from "@/components/confirm-button";
import { ChoiceField, DateTextField, FormDialog, TextField, ViewDialog } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { StateLabel } from "@/components/state-label";
import { useOpenLink } from "@/lib/use-open-link";
import { addVendorService, removeRate, saveService, setServiceActive } from "./actions";
import { OPEN } from "./centers";

type Sent = Record<string, string> | null;

/** What a service is called and which note form its visits use. */
function NameFields({ v, at = "", s, optional }: { v: Sent; at?: string; s?: VendorService; optional?: boolean }) {
  const { t, terms } = useWords();
  const w = t.office.centers;
  const kind = v?.[`${at}kind`] ?? s?.kind ?? "";
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]">
      <TextField label={w.service} name={`${at}name`} defaultValue={v?.[`${at}name`] ?? s?.name} required={!optional} maxLength={120} />
      {/* Nothing is chosen for the person: the wrong form would show in every visit's note. */}
      <ChoiceField label={w.form.noteForm} name={`${at}kind`} options={s?.kind ? terms.serviceLong : ({ "": w.form.chooseForm, ...terms.serviceLong } satisfies Record<"" | ClientService, string>)} defaultValue={kind} />
    </div>
  );
}

/** A new service: its codes and its first rate. In "Add Regional Center" the names start with "first-" and may all stay empty. */
export function NewServiceFields({ v, at = "", optional }: { v: Sent; at?: string; optional?: boolean }) {
  const { t, terms } = useWords();
  const w = t.office.centers;
  const need = !optional;
  return (
    <>
      <NameFields v={v} at={at} optional={!need} />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <TextField label={w.vendorNumber} name={`${at}vendorNumber`} defaultValue={v?.[`${at}vendorNumber`]} required={need} maxLength={20} />
        <TextField label={w.form.serviceCode} name={`${at}serviceCode`} defaultValue={v?.[`${at}serviceCode`]} required={need} maxLength={20} />
        <TextField label={w.form.subCode} name={`${at}subCode`} defaultValue={v?.[`${at}subCode`]} maxLength={10} />
        <TextField label={w.rate} name={`${at}rate`} defaultValue={v?.[`${at}rate`]} required={need} inputMode="decimal" />
        <ChoiceField label={w.form.per} name={`${at}unit`} options={terms.unit} defaultValue={v?.[`${at}unit`] ?? "hour"} />
        <DateTextField mode="pick" label={w.form.startsOn} name={`${at}effectiveFrom`} defaultValue={v?.[`${at}effectiveFrom`]} required={need} />
      </div>
    </>
  );
}

/** PLAT-07: one more service this center pays for. "?open=new-service" opens it (To do's "Add service"). */
export function AddServiceDialog({ centerId, center }: { centerId: string; center: string }) {
  const { t } = useWords();
  const w = t.office.centers.form;
  const [open, setOpen] = useOpenLink(OPEN.newService);
  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.addService}</Button>}
      title={w.addService}
      description={w.addServiceText(center)}
      action={addVendorService.bind(null, centerId)}
      submitLabel={w.addService}
      size="lg"
    >
      {(v) => <NewServiceFields v={v} />}
    </FormDialog>
  );
}

/** Every rate a service has had, newest first. A rate no month was invoiced at is a typing mistake that can still be taken away. */
function Rates({ service, canEdit }: { service: VendorService; canEdit: boolean }) {
  const { t, terms, f } = useWords();
  const w = t.office.centers;
  const states = t.shared.authorization;
  const now = service.currentRate;
  return (
    <List>
      {service.rates.map((r) => {
        const state = r.id === now?.id ? "inEffect" : !now || r.effectiveFrom > now.effectiveFrom ? "notStarted" : "ended";
        return (
          <ListRow key={r.id} className="flex-wrap items-center justify-between gap-x-3 gap-y-1 px-0 py-2">
            <span className="flex min-w-0 flex-col">
              <span><span className="font-semibold tabular-nums">{f.money(r.rateCents)}</span> <span className="text-secondary">{terms.unitPer[service.unit]}</span></span>
              <span className="text-sm text-secondary">{w.form.startsOn} {f.date(r.effectiveFrom)}</span>
            </span>
            <span className="flex items-center gap-2">
              <StateLabel text={states[state]} tone={state === "inEffect" ? "ok" : state === "notStarted" ? "waiting" : "muted"} />
              {canEdit && !r.invoiced && <RemoveRate serviceId={service.id} rateId={r.id} name={w.form.removeRate(f.money(r.rateCents), f.date(r.effectiveFrom))} />}
            </span>
          </ListRow>
        );
      })}
    </List>
  );
}

function RemoveRate({ serviceId, rateId, name }: { serviceId: string; rateId: string; name: string }) {
  const { t } = useWords();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button type="button" size="sm" className="max-sm:min-h-11" aria-label={name} loading={pending} onClick={() => start(async () => setError(await removeRate(serviceId, rateId)))}>
        {t.common.remove}
      </Button>
      {error && <span role="alert" className="text-sm text-error">{error}</span>}
    </>
  );
}

/** For a reader who does not change settings: the rates a service has had. */
export function RatesDialog({ service }: { service: VendorService }) {
  const { t } = useWords();
  const w = t.office.centers;
  return (
    <ViewDialog trigger={<Button size="sm" className="max-sm:min-h-11" aria-label={w.ratesOf(service.name)}>{w.rates}</Button>} title={w.ratesOf(service.name)} description={w.servicesText}>
      <Rates service={service} canEdit={false} />
    </ViewDialog>
  );
}

/** What an invoice or an authorization already uses is shown, not offered. */
function CodeFields({ v, s }: { v: Sent; s: VendorService }) {
  const { t, terms } = useWords();
  const w = t.office.centers;
  const kept = [
    ...(s.invoiced ? [[w.vendorNumber, s.vendorNumber], [w.form.serviceCode, s.serviceCode], ...(s.subCode ? [[w.form.subCode, s.subCode]] : [])] : []),
    ...(s.authorized ? [[w.form.unit, terms.unit[s.unit]]] : []),
  ] as [string, string][];
  return (
    <div className="flex flex-col gap-2">
      {!s.invoiced && (
        <div className={`grid grid-cols-2 gap-4 ${s.authorized ? "sm:grid-cols-3" : "sm:grid-cols-4"}`}>
          <TextField label={w.vendorNumber} name="vendorNumber" defaultValue={v?.vendorNumber ?? s.vendorNumber} required maxLength={20} />
          <TextField label={w.form.serviceCode} name="serviceCode" defaultValue={v?.serviceCode ?? s.serviceCode} required maxLength={20} />
          <TextField label={w.form.subCode} name="subCode" defaultValue={v?.subCode ?? s.subCode} maxLength={10} />
          {!s.authorized && <ChoiceField label={w.form.unit} name="unit" options={terms.unit} defaultValue={v?.unit ?? s.unit} />}
        </div>
      )}
      {kept.length > 0 && (
        <MetadataList>
          {kept.map(([label, value]) => <MetadataItem key={label} label={label}>{value}</MetadataItem>)}
        </MetadataList>
      )}
      <p className="text-sm text-secondary">
        {s.invoiced ? w.form.codesKept : w.form.codesFree}
        {s.authorized && !s.invoiced && ` ${w.form.unitKept}`}
      </p>
    </div>
  );
}

interface EditProps {
  service: VendorService;
  center: string;
  /** Set when finished visits wait for a rate, or it has none. */
  gap: ServiceGap | undefined;
}

/** PLAT-07 (D-114): a service's codes and rates on one form, and the way to end it. */
function ServiceDialog({ service: s, center, gap, open, setOpen, trigger }: EditProps & { open: boolean; setOpen: (open: boolean) => void; trigger?: React.ReactElement }) {
  const { t, f } = useWords();
  const w = t.office.centers.form;
  // The month the first waiting visit is in: a rate from its first day covers every one of them.
  const suggested = gap?.since ? `${gap.since.slice(0, 7)}-01` : "";
  return (
    <FormDialog
      {...(trigger ? { trigger } : {})}
      open={open}
      onOpenChange={setOpen}
      title={w.editService}
      description={center}
      action={saveService.bind(null, s.id, suggested)}
      submitLabel={w.saveService}
      size="lg"
      aside={<EndOrUse service={s} done={() => setOpen(false)} />}
    >
      {(v) => (
        <>
          <NameFields v={v} s={s} />
          <CodeFields v={v} s={s} />
          <Fieldset className="flex flex-col gap-3 border-t border-base-200 pt-4">
            <FieldsetLegend className="float-left">{t.office.centers.rates}</FieldsetLegend>
            {gap && (
              <Alert color="warning" variant="soft">
                <AlertTriangle aria-hidden />
                <span>{gap.rated ? w.noRateThen(gap.visits, f.dateShort(gap.since!)) : w.noRateYet(gap.visits, gap.since && f.dateShort(gap.since))}</span>
              </Alert>
            )}
            {s.rates.length > 0 && <Rates service={s} canEdit />}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField label={w.newRate} name="rate" defaultValue={v?.rate} inputMode="decimal" {...(gap ? {} : { hint: w.rateHint })} />
              <DateTextField mode="pick" label={w.startsOn} name="effectiveFrom" defaultValue={v?.effectiveFrom ?? suggested} {...(gap?.since ? { hint: w.startsHint } : {})} />
            </div>
          </Fieldset>
          {s.active && s.openFor > 0 && <p className="text-sm text-secondary">{w.openFor(s.openFor)}</p>}
        </>
      )}
    </FormDialog>
  );
}

/** End a service nobody has an open authorization for, or use an ended one again. */
function EndOrUse({ service: s, done }: { service: VendorService; done: () => void }) {
  const w = useWords().t.office.centers;
  const [pending, start] = useTransition();
  const set = async (active: boolean) => {
    const refused = await setServiceActive(s.id, active);
    if (!refused) done();
    return refused;
  };
  if (!s.active) {
    return <Button type="button" className="max-sm:w-full" loading={pending} onClick={() => start(async () => void (await set(true)))}>{w.form.useAgain}</Button>;
  }
  if (s.openFor) return null;
  return (
    <ConfirmButton
      trigger={(open) => <Button type="button" className="max-sm:w-full" onClick={open}>{w.form.endService}</Button>}
      title={w.form.endTitle(s.name)}
      lines={[
        { tone: "main", result: w.form.endNoNew, detail: w.form.endNoNewText },
        { tone: "none", result: w.form.endKept, detail: w.form.endKeptText },
      ]}
      confirmLabel={w.form.endService}
      pendingLabel={w.stop.pending}
      cancelLabel={w.form.keepService}
      run={() => set(false)}
    />
  );
}

/** The row's own Edit. */
export function EditServiceButton(p: EditProps) {
  const { t } = useWords();
  const [open, setOpen] = useState(false);
  return (
    <ServiceDialog
      {...p}
      open={open}
      setOpen={setOpen}
      trigger={<Button size="sm" className="max-sm:min-h-11" aria-label={t.office.centers.editService(p.service.name)}>{t.common.edit}</Button>}
    />
  );
}

/** "?open=service-ID", from To do's "Add rate" and "Set form". The page opens it; there is no button of its own. */
export function EditServiceLink(p: EditProps) {
  const [open, setOpen] = useOpenLink(OPEN.service(p.service.id));
  return <ServiceDialog {...p} open={open} setOpen={setOpen} />;
}
