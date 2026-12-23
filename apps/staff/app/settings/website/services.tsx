"use client";

import Link from "next/link";
import { Card, CardBody, Checkbox, Heading } from "@wizeworks/silicaui-react";
import { MAX_SERVICE_STEPS, PRIVATE_PAY_SERVICES, SERVICE_BODY_MAX, SERVICE_STEP_MAX, SERVICE_SUMMARY_MAX, type WebsiteService } from "@tendline/contracts";
import { TextAreaField, TextField } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { useWords } from "@/components/lang";
import { FieldPair, FormSection } from "@/components/record-parts";
import { saveService } from "./actions";

const offeredPrivately = (s: WebsiteService) => (PRIVATE_PAY_SERVICES as readonly string[]).includes(s.kind);

/** WEB-13 (D-131, form pages): a service's words in both languages, and whether it is offered privately. */
export function ServiceForm({ service }: { service: WebsiteService }) {
  const { t } = useWords();
  const s = t.settings;
  const w = s.website.services;
  const back = "/settings/website#website-services";
  return (
    <PageForm action={saveService.bind(null, service.kind)} submitLabel={w.save} cancelHref={back} done={back}>
      {(values) => {
        const v = (key: string, saved: string | null | undefined) => values?.[key] ?? saved ?? "";
        return (
          <>
            {offeredPrivately(service) && (
              <FormSection id="service-pays" title={w.whoPays}>
                <div className="flex flex-col gap-1">
                  <Checkbox name="privatePay" value="yes" defaultChecked={values ? values.privatePay === "yes" : service.privatePay} color="primary">
                    {w.privatePay}
                  </Checkbox>
                  <p className="field-description">{w.privatePayHint}</p>
                </div>
              </FormSection>
            )}
            <FormSection id="service-words" title={w.wordsSection}>
              <FieldPair>
                <TextAreaField label={s.inEnglish(w.summary)} name="summaryEn" defaultValue={v("summaryEn", service.summary?.en)} maxLength={SERVICE_SUMMARY_MAX} rows={3} hint={w.summaryHint} />
                <TextAreaField label={s.inSpanish(w.summary)} name="summaryEs" defaultValue={v("summaryEs", service.summary?.es)} maxLength={SERVICE_SUMMARY_MAX} rows={3} />
              </FieldPair>
              <FieldPair>
                <TextAreaField label={s.inEnglish(w.body)} name="bodyEn" defaultValue={v("bodyEn", service.body?.en)} maxLength={SERVICE_BODY_MAX} rows={7} hint={w.bodyHint} />
                <TextAreaField label={s.inSpanish(w.body)} name="bodyEs" defaultValue={v("bodyEs", service.body?.es)} maxLength={SERVICE_BODY_MAX} rows={7} />
              </FieldPair>
            </FormSection>
            <FormSection id="service-steps" title={w.steps} lede={w.stepsHint(MAX_SERVICE_STEPS)}>
              {Array.from({ length: MAX_SERVICE_STEPS }, (_, i) => (
                <FieldPair key={i}>
                  <TextField label={s.inEnglish(w.step(i + 1))} name={`step${i}En`} defaultValue={v(`step${i}En`, service.steps[i]?.en)} maxLength={SERVICE_STEP_MAX} />
                  <TextField label={s.inSpanish(w.step(i + 1))} name={`step${i}Es`} defaultValue={v(`step${i}Es`, service.steps[i]?.es)} maxLength={SERVICE_STEP_MAX} />
                </FieldPair>
              ))}
            </FormSection>
          </>
        );
      }}
    </PageForm>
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
                  <Link href={`/settings/website/services/${service.kind}`} className="btn btn-sm max-sm:min-h-11" aria-label={w.edit(name)}>
                    {t.common.edit}
                  </Link>
                </li>
              );
            })}
          </ul>
        </CardBody>
      </Card>
    </>
  );
}
