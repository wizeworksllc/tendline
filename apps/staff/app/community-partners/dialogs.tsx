"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Fieldset, FieldsetLegend, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import { PARTNER_PAYERS, type Facility, type PartnerPayer } from "@tendline/contracts";
import { Plus } from "@tendline/ui/icons";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { FieldPair, FormSection } from "@/components/record-parts";
import { useWords } from "@/components/lang";
import { BASE } from "@/lib/private-pay";
import { useOpenLink } from "@/lib/use-open-link";
import { addFacility, setPayer, updateFacility } from "./actions";

type Customers = { id: string; name: string }[];
type Sent = Record<string, string> | null;

/** What a place is and where: the same fields to add and to edit it. */
function PlaceFields({ v, f }: { v: Sent; f?: Facility }) {
  const { t, terms } = useWords();
  const s = t.settings;
  const w = s.facilities;
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_minmax(0,13rem)]">
        <TextField label={s.name} name="name" defaultValue={v?.name ?? f?.name} required maxLength={200} />
        <ChoiceField label={w.kindOfPlace} name="type" options={terms.facilityType} defaultValue={v?.type ?? f?.type ?? "group_home"} />
      </div>
      <TextField label={w.street} name="addressLine" defaultValue={v?.addressLine ?? f?.addressLine} required maxLength={200} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,2fr)]">
        <TextField label={w.city} name="city" defaultValue={v?.city ?? f?.city} required maxLength={100} />
        <TextField label={w.zip} name="zip" defaultValue={v?.zip ?? f?.zip} required maxLength={10} inputMode="numeric" />
        <TextField label={s.phone} name="phone" type="tel" defaultValue={v?.phone ?? f?.phone} maxLength={20} />
      </div>
    </>
  );
}

/**
 * D-111: who pays for sessions at a place. "This partner" makes its customer
 * record, so it asks who gets the invoices; "Another customer" picks one.
 */
function PayerFields({ v, customers, choices }: { v: Sent; customers: Customers; choices: readonly PartnerPayer[] }) {
  const { t, terms } = useWords();
  const w = t.office.partners.payer;
  const [payer, setPayer] = useState((v?.payer as PartnerPayer | undefined) ?? choices[0]!);
  return (
    <>
      <Fieldset>
        <FieldsetLegend>{w.question}</FieldsetLegend>
        <RadioGroup name="payer" value={payer} onValueChange={(x) => setPayer(x as PartnerPayer)} color="primary" className="mt-2">
          {choices.map((c) => (
            <RadioOption key={c} value={c} className="items-start max-sm:min-h-11">
              <span className="flex flex-col">
                <span className="font-semibold">{terms.partnerPayer[c]}</span>
                <span className="text-sm text-secondary">{w.hint[c]}</span>
              </span>
            </RadioOption>
          ))}
        </RadioGroup>
      </Fieldset>
      {payer === "self" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label={w.contact} name="contactName" defaultValue={v?.contactName} maxLength={200} />
          <TextField label={w.email} name="email" type="email" defaultValue={v?.email} maxLength={254} />
        </div>
      )}
      {payer === "other" && (
        <ChoiceField
          label={w.customer}
          name="customerId"
          options={{ "": w.choose, ...Object.fromEntries(customers.map((c) => [c.id, c.name])) }}
          defaultValue={v?.customerId ?? ""}
        />
      )}
    </>
  );
}

/** "Another customer" only when there is one to pick. */
const payersWith = (customers: Customers, first: readonly PartnerPayer[]) => first.filter((p) => p !== "other" || customers.length > 0);

/** VISIT-10, D-111: add a home or program, with who pays for sessions there. An agency that only pays is added in Billing. */
export function AddFacilityDialog({ customers }: { customers: Customers }) {
  const { t } = useWords();
  const w = t.settings.facilities;
  const say = t.office.partners.add;
  return (
    <FormDialog
      trigger={
        <Button color="primary">
          <Plus aria-hidden />
          {w.add}
        </Button>
      }
      title={w.add}
      description={
        <>
          {say.text} {say.agency} <Link href={`${BASE}/customers`} className="link link-primary">{say.customers}</Link>.
        </>
      }
      action={addFacility}
      submitLabel={w.add}
      size="lg"
    >
      {(v) => (
        <>
          <PlaceFields v={v} />
          <PayerFields v={v} customers={customers} choices={payersWith(customers, PARTNER_PAYERS)} />
        </>
      )}
    </FormDialog>
  );
}

/** D-111: "?open=payer", from To do's "Add payer". The page opens it; there is no button of its own. */
export function PayerDialog({ facility, customers }: { facility: Facility; customers: Customers }) {
  const { t } = useWords();
  const w = t.office.partners.payer;
  const [open, setOpen] = useOpenLink("payer");
  return (
    <FormDialog open={open} onOpenChange={setOpen} title={w.title(facility.name)} action={setPayer.bind(null, facility.id)} submitLabel={w.save}>
      {(v) => <PayerFields v={v} customers={customers} choices={payersWith(customers, PARTNER_PAYERS.filter((p) => p !== "nobody"))} />}
    </FormDialog>
  );
}

/**
 * VISIT-10 (D-131): a place's details on a form page of their own: nine fields.
 * To do's "Fix address" opens it.
 */
export function FacilityForm({ facility: f, customers, radius }: { facility: Facility; customers: Customers; radius: number }) {
  const { t } = useWords();
  const s = t.settings;
  const w = s.facilities;
  const r = t.office.records.partner;
  const back = `/community-partners/${f.id}`;
  // A payer made inactive since still shows as the one chosen, so saving never drops it.
  const payers = f.customer && !customers.some((c) => c.id === f.customer!.id) ? [f.customer, ...customers] : customers;
  return (
    <PageForm action={updateFacility.bind(null, f.id)} submitLabel={r.save} cancelHref={back} done={back}>
      {(v) => (
        <>
          <FormSection id="partner-place" title={r.place} lede={w.about}>
            <PlaceFields v={v} f={f} />
          </FormSection>
          <FormSection id="partner-sessions" title={r.sessions}>
            <FieldPair>
              {payers.length > 0 && (
                <ChoiceField
                  label={t.office.partners.paysSessions}
                  name="customerId"
                  options={{ "": t.office.partners.nobodyPays, ...Object.fromEntries(payers.map((c) => [c.id, c.name])) }}
                  defaultValue={v?.customerId ?? f.customer?.id ?? ""}
                  hint={w.billedForHint}
                />
              )}
              <TextField
                label={w.distance}
                name="radiusMeters"
                defaultValue={v?.radiusMeters ?? (f.radiusMeters != null ? String(f.radiusMeters) : "")}
                inputMode="numeric"
                maxLength={5}
                hint={w.distanceHint(radius)}
              />
            </FieldPair>
          </FormSection>
          <FormSection id="partner-status" title={s.status}>
            <ChoiceField label={s.status} name="active" options={{ true: w.activeOption, false: w.inactiveOption }} defaultValue={v?.active ?? String(f.active)} />
          </FormSection>
        </>
      )}
    </PageForm>
  );
}
