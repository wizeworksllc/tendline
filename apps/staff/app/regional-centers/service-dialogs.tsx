"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Button, List, ListRow, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { ClientService, ServiceGap, VendorService } from "@tendline/contracts";
import { AlertTriangle } from "@tendline/ui/icons";
import { ConfirmButton } from "@/components/confirm-button";
import { ChoiceField, DateTextField, TextField, ViewDialog } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { FieldPair, FormSection } from "@/components/record-parts";
import { useWords } from "@/components/lang";
import { StateLabel } from "@/components/state-label";
import { addVendorService, removeRate, saveService, setServiceActive } from "./actions";

type Sent = Record<string, string> | null;

/** What a service is called and which kind it is, which picks the template of its visits' notes. */
function NameFields({ v, at = "", s, optional }: { v: Sent; at?: string; s?: VendorService; optional?: boolean }) {
  const { t, terms } = useWords();
  const w = t.office.centers;
  const kind = v?.[`${at}kind`] ?? s?.kind ?? "";
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]">
      <TextField label={w.form.name} name={`${at}name`} defaultValue={v?.[`${at}name`] ?? s?.name} required={!optional} maxLength={120} />
      {/* Nothing is chosen for the person: the wrong template would show in every visit's note. */}
      <ChoiceField label={w.form.kind} hint={w.form.kindHint} name={`${at}kind`} options={s?.kind ? terms.serviceLong : ({ "": w.form.chooseKind, ...terms.serviceLong } satisfies Record<"" | ClientService, string>)} defaultValue={kind} />
    </div>
  );
}

interface NewFields {
  v: Sent;
  at?: string;
  optional?: boolean;
}

/** What a new service is and its codes. */
function NewCodeFields({ v, at = "", optional }: NewFields) {
  const { t } = useWords();
  const w = t.office.centers;
  const need = !optional;
  return (
    <>
      <NameFields v={v} at={at} optional={!need} />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <TextField label={w.vendorNumber} name={`${at}vendorNumber`} defaultValue={v?.[`${at}vendorNumber`]} required={need} maxLength={20} />
        <TextField label={w.form.serviceCode} name={`${at}serviceCode`} defaultValue={v?.[`${at}serviceCode`]} required={need} maxLength={20} />
        <TextField label={w.form.subCode} name={`${at}subCode`} defaultValue={v?.[`${at}subCode`]} maxLength={10} />
      </div>
    </>
  );
}

/** A new service's first rate, and the day it starts. */
function FirstRateFields({ v, at = "", optional }: NewFields) {
  const { t, terms } = useWords();
  const w = t.office.centers;
  const need = !optional;
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      <TextField label={w.rate} name={`${at}rate`} defaultValue={v?.[`${at}rate`]} required={need} inputMode="decimal" />
      <ChoiceField label={w.form.per} name={`${at}unit`} options={terms.unit} defaultValue={v?.[`${at}unit`] ?? "hour"} />
      <DateTextField mode="pick" label={w.form.startsOn} name={`${at}effectiveFrom`} defaultValue={v?.[`${at}effectiveFrom`]} required={need} />
    </div>
  );
}

/** A new service: its codes and its first rate. In "Add Regional Center" the names start with "first-" and may all stay empty. */
export function NewServiceFields(p: NewFields) {
  return (
    <>
      <NewCodeFields {...p} />
      <FirstRateFields {...p} />
    </>
  );
}

/**
 * PLAT-07 (D-131, D-147): one more service a center pays for, on a page of its own. From a center's page
 * the center is known (`centerId`); from Services the person chooses it first, from `centers`, by ID.
 */
export function NewServiceForm({ back, ...from }: { back: string } & ({ centerId: string } | { centers: Record<string, string> })) {
  const { t } = useWords();
  const w = t.office.centers;
  return (
    <PageForm action={addVendorService.bind(null, "centerId" in from ? from.centerId : null)} submitLabel={w.form.addService} cancelHref={back} done={back}>
      {(v) => (
        <>
          {"centers" in from && (
            <FormSection id="service-center" title={t.office.services.whoPays}>
              <ChoiceField label={w.center} name="centerId" options={{ "": t.office.services.chooseCenter, ...from.centers }} defaultValue={v?.centerId ?? ""} />
            </FormSection>
          )}
          <FormSection id="service-new" title={w.service}>
            <NewCodeFields v={v} />
          </FormSection>
          <FormSection id="service-rate" title={w.rate}>
            <FirstRateFields v={v} />
          </FormSection>
        </>
      )}
    </PageForm>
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

/** PLAT-07 (D-114, D-131): a service's codes and rates on one form page, and the way to end it. */
export function ServiceForm({ service: s, gap, back }: { service: VendorService; gap: ServiceGap | undefined; back: string }) {
  const { t, f } = useWords();
  const w = t.office.centers.form;
  const router = useRouter();
  // The month the first waiting visit is in: a rate from its first day covers every one of them.
  const suggested = gap?.since ? `${gap.since.slice(0, 7)}-01` : "";
  return (
    <PageForm action={saveService.bind(null, s.id, suggested)} submitLabel={w.saveService} cancelHref={back} done={back}>
      {(v) => (
        <>
          <FormSection id="service-name" title={t.office.centers.service}>
            <NameFields v={v} s={s} />
          </FormSection>
          <FormSection id="service-codes" title={t.office.records.center.codes}>
            <CodeFields v={v} s={s} />
          </FormSection>
          <FormSection id="service-rates" title={t.office.centers.rates}>
            {gap && (
              <Alert color="warning" variant="soft">
                <AlertTriangle aria-hidden />
                <span>{gap.rated ? w.noRateThen(gap.visits, f.dateShort(gap.since!)) : w.noRateYet(gap.visits, gap.since && f.dateShort(gap.since))}</span>
              </Alert>
            )}
            {s.rates.length > 0 && <Rates service={s} canEdit />}
            <FieldPair>
              <TextField label={w.newRate} name="rate" defaultValue={v?.rate} inputMode="decimal" {...(gap ? {} : { hint: w.rateHint })} />
              <DateTextField mode="pick" label={w.startsOn} name="effectiveFrom" defaultValue={v?.effectiveFrom ?? suggested} {...(gap?.since ? { hint: w.startsHint } : {})} />
            </FieldPair>
          </FormSection>
          <FormSection id="service-use" title={t.office.records.center.inUse}>
            {s.active && s.openFor > 0 && <p className="text-sm text-secondary">{w.openFor(s.openFor)}</p>}
            <div className="flex">
              <EndOrUse service={s} done={() => router.push(back)} />
            </div>
          </FormSection>
        </>
      )}
    </PageForm>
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

/** D-131: the row's own Edit opens the service's form page. */
export function EditServiceButton({ service, href }: { service: VendorService; href: string }) {
  const { t } = useWords();
  return (
    <Link href={href} className="btn btn-sm max-sm:min-h-11" aria-label={t.office.centers.editService(service.name)}>
      {t.common.edit}
    </Link>
  );
}
