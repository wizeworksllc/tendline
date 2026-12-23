"use client";

import type { StaffMember } from "@tendline/contracts";
import { CheckboxesField, ChoiceField, DateTextField, TextField, picked } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { useWords } from "@/components/lang";
import { FieldPair, FormSection } from "@/components/record-parts";
import { createClient } from "../actions";
import { centerOptions, type CenterOption } from "../dialogs";

/** CLIENT-01 (D-131): eight fields, so a form page, not a dialog. A good save opens the new record. */
export function AddClientForm({ centers, bcbas }: { centers: CenterOption[]; bcbas: StaffMember[] }) {
  const { t, terms } = useWords();
  const w = t.clients.dialogs;
  const p = t.clients.profile;
  const k = t.clients.field;
  return (
    <PageForm action={createClient} submitLabel={w.addClient} cancelHref="/individuals" done="/individuals">
      {(v) => (
        <>
          <input type="hidden" name="services-shown" value="1" />
          <FormSection id="add-about" title={p.about}>
            <FieldPair>
              <TextField label={k.firstName} name="firstName" defaultValue={v?.firstName} required maxLength={80} />
              <TextField label={k.lastName} name="lastName" defaultValue={v?.lastName} required maxLength={80} />
            </FieldPair>
            <FieldPair>
              <DateTextField mode="type" label={k.dob} name="dob" defaultValue={v?.dob} required />
              <TextField label={k.uci} name="uci" defaultValue={v?.uci} mono maxLength={7} hint={w.uciHint} />
            </FieldPair>
            <ChoiceField label={k.language} name="language" options={terms.language} defaultValue={v?.language ?? "en"} />
          </FormSection>
          <FormSection id="add-services" title={p.services} lede={w.servicesLede}>
            <FieldPair>
              <ChoiceField label={k.regionalCenter} name="regionalCenterId" options={centerOptions(centers)} defaultValue={v?.regionalCenterId ?? centers[0]?.id ?? ""} />
              <ChoiceField
                label={k.bcba}
                name="bcbaId"
                options={{ "": k.notAssignedYet, ...Object.fromEntries(bcbas.map((b) => [b.id, b.name])) }}
                defaultValue={v?.bcbaId ?? ""}
              />
            </FieldPair>
            <CheckboxesField legend={k.services} name="services" options={terms.serviceLong} checked={v ? picked(v.services) : ["crisis"]} />
          </FormSection>
        </>
      )}
    </PageForm>
  );
}
