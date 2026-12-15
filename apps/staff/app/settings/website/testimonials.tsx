"use client";

import { useState, useTransition } from "react";
import { Badge, Button, Card, CardBody, Checkbox, Heading, Switch } from "@wizeworks/silicaui-react";
import { CLIENT_SERVICES, MAX_TESTIMONIALS, TESTIMONIAL_NAME_MAX, TESTIMONIAL_QUOTE_MAX, TESTIMONIAL_ROLES, type Testimonial } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { RemoveButton } from "@/components/remove-button";
import { removeTestimonial, saveTestimonial, setTestimonialShown } from "./actions";

/** WEB-15: a quote's fields, for adding one or changing one. Adding also asks for the person's written agreement. */
function TestimonialFields({ quote, values }: { quote: Testimonial | null; values: Record<string, string> | null }) {
  const { t, terms } = useWords();
  const s = t.settings;
  const w = s.website.testimonials;
  const v = (key: string, saved: string | null | undefined) => values?.[key] ?? saved ?? "";
  const roles = Object.fromEntries(TESTIMONIAL_ROLES.map((r) => [r, terms.testimonialRole[r]]));
  const services = { "": w.anyService, ...Object.fromEntries(CLIENT_SERVICES.map((k) => [k, terms.serviceLong[k]])) };
  return (
    <>
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <TextAreaField label={s.inEnglish(w.quote)} name="quoteEn" defaultValue={v("quoteEn", quote?.quote.en)} maxLength={TESTIMONIAL_QUOTE_MAX} required rows={5} hint={w.quoteHint} />
        <TextAreaField label={s.inSpanish(w.quote)} name="quoteEs" defaultValue={v("quoteEs", quote?.quote.es)} maxLength={TESTIMONIAL_QUOTE_MAX} required rows={5} />
      </div>
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <TextField label={w.name} name="name" defaultValue={v("name", quote?.name)} maxLength={TESTIMONIAL_NAME_MAX} hint={w.nameHint} />
        <ChoiceField label={w.role} name="role" options={roles} defaultValue={v("role", quote?.role ?? "family")} />
        <ChoiceField label={w.service} name="service" options={services} defaultValue={v("service", quote?.service ?? "")} />
        <TextField label={w.place} name="position" defaultValue={v("position", String(quote?.position ?? 1))} inputMode="numeric" maxLength={2} hint={w.placeHint} />
      </div>
      {!quote && (
        <div className="flex flex-col gap-1">
          <Checkbox name="consent" value="yes" defaultChecked={values?.consent === "yes"} color="primary">
            {w.consent}
          </Checkbox>
          <p className="field-description">{w.consentHint}</p>
        </div>
      )}
    </>
  );
}

/** One quote: its words, who said it, shown or hidden, and the buttons to change it. */
function TestimonialRow({ quote }: { quote: Testimonial }) {
  const { lang, t, terms } = useWords();
  const s = t.settings;
  const w = s.website.testimonials;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const role = terms.testimonialRole[quote.role];
  const who = quote.name ?? role;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-base-300 py-4 first:border-t-0">
      <span className="flex min-w-0 flex-[1_1_18rem] flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <span className={`line-clamp-2 ${quote.shown ? "" : "text-secondary"}`}>{`“${quote.quote[lang]}”`}</span>
          {!quote.shown && <Badge size="sm" variant="soft" color="neutral">{w.hidden}</Badge>}
        </span>
        <span className="text-sm text-secondary">{w.line(quote.name ? `${quote.name}, ${role}` : role, quote.service ? terms.serviceLong[quote.service] : w.anyService, quote.position)}</span>
        {error && <span role="alert" className="text-sm text-error">{error}</span>}
      </span>
      <span className="flex items-center gap-1">
        <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11">{t.common.edit}</Button>} title={s.editNamed(w.title(who))} action={saveTestimonial.bind(null, quote.id)} submitLabel={t.common.save} size="lg">
          {(v) => <TestimonialFields quote={quote} values={v} />}
        </FormDialog>
        <RemoveButton
          label={t.common.remove}
          title={s.removeNamed(w.title(who))}
          confirmLabel={w.remove}
          pendingLabel={s.removing}
          cancelLabel={w.keep}
          impact={async () => ({
            lines: [
              { tone: "main", result: w.offNow, detail: w.hideInstead },
              { tone: "none", result: w.deleted, detail: w.cannotUndo },
            ],
            error: null,
          })}
          remove={() => removeTestimonial(quote.id)}
        />
        <label className="ml-2 inline-flex min-w-20 items-center gap-2">
          <Switch
            color="primary"
            size="sm"
            aria-label={w.isShown(who)}
            checked={quote.shown}
            disabled={pending}
            onCheckedChange={(next) => start(async () => setError(await setTestimonialShown(quote.id, next)))}
          />
          <span aria-hidden className={`text-sm ${quote.shown ? "" : "text-secondary"}`}>{quote.shown ? w.shown : w.hidden}</span>
        </label>
      </span>
    </li>
  );
}

/** WEB-15: what people say about the agency. A shown quote is on the website at once. */
export function WebsiteTestimonials({ testimonials }: { testimonials: Testimonial[] }) {
  const { t } = useWords();
  const w = t.settings.website.testimonials;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={5} id="website-testimonials">{w.heading}</Heading>
          <p className="text-secondary">{w.text}</p>
        </div>
        {testimonials.length < MAX_TESTIMONIALS && (
          <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11 max-sm:px-4">{w.add}</Button>} title={w.add} description={w.addText} action={saveTestimonial.bind(null, null)} submitLabel={w.add} size="lg">
            {(v) => <TestimonialFields quote={null} values={v} />}
          </FormDialog>
        )}
      </div>
      {testimonials.length > 0 ? (
        <Card>
          <CardBody className="gap-0 px-5 py-1 sm:px-6">
            <ul>
              {testimonials.map((q) => (
                <TestimonialRow key={q.id} quote={q} />
              ))}
            </ul>
          </CardBody>
        </Card>
      ) : (
        <p className="text-secondary">{w.none}</p>
      )}
    </>
  );
}
