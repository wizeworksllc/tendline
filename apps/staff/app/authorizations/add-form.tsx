"use client";

import { useId, useState, useTransition } from "react";
import { Combobox, FieldStatus, Label } from "@wizeworks/silicaui-react";
import { AuthorizationTerms } from "@/app/individuals/auth-terms";
import { ChoiceField, TextField, useFieldError } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { useWords } from "@/components/lang";
import { FormSection } from "@/components/record-parts";
import { today } from "@/lib/format";
import { addAuthorizationFor, servicesFor, type CenterServices } from "./actions";
import { LIST } from "./authorizations";

type Person = { value: string; label: string };

/** AUTH-01, AUTH-02, AUTH-08: the form of the individual's record, which asks first whose authorization it is. */
export function AddAuthorizationForm({ people }: { people: Person[] }) {
  const { t } = useWords();
  const w = t.authorizations.form;
  const k = t.clients.dialogs;
  const [client, setClient] = useState("");
  const [found, setFound] = useState<CenterServices | "failed" | null>(null);
  const [service, setService] = useState("");
  const [loading, load] = useTransition();
  const choose = (id: string) => {
    setClient(id);
    setFound(null);
    setService("");
    if (!id) return;
    load(async () => {
      const got = await servicesFor(id).catch(() => null);
      setFound(got ?? "failed");
      if (got) setService(got.services[0]?.id ?? "");
    });
  };
  const services = found && found !== "failed" ? found.services : [];
  const hint = found === "failed" ? w.failed : found ? (services.length ? w.center(found.center) : w.noServices(found.center)) : loading ? t.common.loading : undefined;
  return (
    <PageForm action={addAuthorizationFor} submitLabel={t.authorizations.add} done={LIST}>
      {(v) => (
        <>
          <FormSection id="auth-who" title={w.who}>
            <PersonField people={people} value={client} onChoose={choose} hint={hint} />
          </FormSection>
          <FormSection id="auth-service" title={k.authService}>
            <ChoiceField
              key={client}
              label={t.clients.field.service}
              name="vendorServiceId"
              options={services.length ? Object.fromEntries(services.map((s) => [s.id, s.label])) : { "": client ? (loading ? t.common.loading : w.chooseService) : w.chooseFirst }}
              defaultValue={service}
              onChange={setService}
            />
            <TextField label={k.authNumber} name="number" defaultValue={v?.number} required mono maxLength={30} />
          </FormSection>
          <FormSection id="auth-terms" title={k.authTerms}>
            <AuthorizationTerms unit={services.find((s) => s.id === service)?.unit} period={services.find((s) => s.id === service)?.unitsPeriod} units={v?.unitsAuthorized} approved={v?.unitsApproved} start={v?.startDate ?? today()} end={v?.endDate} />
          </FormSection>
        </>
      )}
    </PageForm>
  );
}

function PersonField({ people, value, onChoose, hint }: { people: Person[]; value: string; onChoose: (id: string) => void; hint: string | undefined }) {
  const { t } = useWords();
  const w = t.authorizations;
  const id = useId();
  const { error, onInput } = useFieldError("clientId");
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label id={id}>{w.individual}</Label>
      <Combobox
        items={people}
        value={people.find((p) => p.value === value) ?? null}
        onValueChange={(next) => {
          onInput?.();
          onChoose((next as Person | null)?.value ?? "");
        }}
        placeholder={w.form.choose}
        emptyMessage={t.visits.dialogs.clientEmpty}
        aria-labelledby={id}
        aria-describedby={`${id}-hint`}
        aria-invalid={Boolean(error)}
        required
      />
      <input type="hidden" name="clientId" value={value} />
      <p id={`${id}-hint`} role="status" className="field-description empty:hidden">{hint}</p>
      {error && <FieldStatus status="error" attached={false}>{error}</FieldStatus>}
    </div>
  );
}
