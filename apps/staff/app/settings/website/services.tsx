"use client";

import { Button, Card, CardBody, Checkbox, Heading } from "@wizeworks/silicaui-react";
import { MAX_SERVICE_STEPS, PRIVATE_PAY_SERVICES, SERVICE_BODY_MAX, SERVICE_STEP_MAX, SERVICE_SUMMARY_MAX, type WebsiteService } from "@tendline/contracts";
import { FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { saveService } from "./actions";

const offeredPrivately = (s: WebsiteService) => (PRIVATE_PAY_SERVICES as readonly string[]).includes(s.kind);

/** WEB-13: a service's words in both languages, and whether it is offered privately. */
function ServiceFields({ service, values }: { service: WebsiteService; values: Record<string, string> | null }) {
  const { t } = useWords();
  const s = t.settings;
  const w = s.website.services;
  const v = (key: string, saved: string | null | undefined) => values?.[key] ?? saved ?? "";
  return (
    <>
      {offeredPrivately(service) && (
        <div className="flex flex-col gap-1">
          <Checkbox name="privatePay" value="yes" defaultChecked={values ? values.privatePay === "yes" : service.privatePay} color="primary">
            {w.privatePay}
          </Checkbox>
          <p className="field-description">{w.privatePayHint}</p>
        </div>
      )}
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <TextAreaField label={s.inEnglish(w.summary)} name="summaryEn" defaultValue={v("summaryEn", service.summary?.en)} maxLength={SERVICE_SUMMARY_MAX} rows={3} hint={w.summaryHint} />
        <TextAreaField label={s.inSpanish(w.summary)} name="summaryEs" defaultValue={v("summaryEs", service.summary?.es)} maxLength={SERVICE_SUMMARY_MAX} rows={3} />
        <TextAreaField label={s.inEnglish(w.body)} name="bodyEn" defaultValue={v("bodyEn", service.body?.en)} maxLength={SERVICE_BODY_MAX} rows={7} hint={w.bodyHint} />
        <TextAreaField label={s.inSpanish(w.body)} name="bodyEs" defaultValue={v("bodyEs", service.body?.es)} maxLength={SERVICE_BODY_MAX} rows={7} />
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 font-semibold">{w.steps}</legend>
        <p className="field-description -mt-2">{w.stepsHint(MAX_SERVICE_STEPS)}</p>
        <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
          {Array.from({ length: MAX_SERVICE_STEPS }, (_, i) => (
            <div key={i} className="contents">
              <TextField label={s.inEnglish(w.step(i + 1))} name={`step${i}En`} defaultValue={v(`step${i}En`, service.steps[i]?.en)} maxLength={SERVICE_STEP_MAX} />
              <TextField label={s.inSpanish(w.step(i + 1))} name={`step${i}Es`} defaultValue={v(`step${i}Es`, service.steps[i]?.es)} maxLength={SERVICE_STEP_MAX} />
            </div>
          ))}
        </div>
      </fieldset>
    </>
  );
}

/** WEB-13: each service, with how it shows and whether the agency wrote its own words. */
export function WebsiteServices({ services }: { services: WebsiteService[] }) {
  const { t, terms } = useWords();
  const w = t.settings.website.services;
  return (
    <>
      <div className="flex flex-col gap-1">
        <Heading level={2} size={5} id="website-services">{w.heading}</Heading>
        <p className="text-secondary">{w.text}</p>
      </div>
      <Card>
        <CardBody className="gap-0 px-5 py-1 sm:px-6">
          <ul>
            {services.map((service) => {
              const name = terms.serviceLong[service.kind];
              const own = service.summary || service.body || service.steps.length > 0;
              return (
                <li key={service.kind} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-base-300 py-4 first:border-t-0">
                  <span className="flex min-w-0 flex-[1_1_18rem] flex-col gap-0.5">
                    <span className="font-semibold">{name}</span>
                    <span className="text-sm text-secondary">{`${service.privatePay ? w.private : w.centerOnly} · ${own ? w.ownWords : w.defaultWords}`}</span>
                  </span>
                  <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11">{t.common.edit}</Button>} title={w.edit(name)} action={saveService.bind(null, service.kind)} submitLabel={t.common.save} size="xl">
                    {(v) => <ServiceFields service={service} values={v} />}
                  </FormDialog>
                </li>
              );
            })}
          </ul>
        </CardBody>
      </Card>
    </>
  );
}
