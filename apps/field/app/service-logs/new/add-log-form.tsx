"use client";

import Link from "next/link";
import { useId, useMemo, useState, useTransition } from "react";
import { Alert, Button, CardBody, Field, Fieldset, FieldsetLegend, FieldControl, FieldLabel, Input, Label, NativeSelect, SelectableCard } from "@wizeworks/silicaui-react";
import { SERVICE_LOG_PLACE_DETAIL_MAX, SERVICE_LOG_PLACES, type ServiceLogPlace, type UnloggedVisit, type VisitOptions } from "@tendline/contracts";
import { placeNeedsWords } from "@tendline/domain";
import { Circle, CircleCheck } from "@tendline/ui/icons";
import { DateField } from "@tendline/ui/date-field";
import { useWords } from "@/components/lang";
import { PickField } from "@/components/pick-field";
import { FieldPair, FormActions, FormSection } from "@/components/record-parts";
import { clientName } from "@/lib/format";
import { failedWords, withDeadline } from "@/lib/settle";
import { addServiceLog } from "./actions";

type FixedPlace = Exclude<ServiceLogPlace, "facility">;
const FIXED = SERVICE_LOG_PLACES.filter((p): p is FixedPlace => p !== "facility");
const isFixed = (v: string): v is FixedPlace => (FIXED as readonly string[]).includes(v);
const NOT_BOOKED = "new";

/**
 * VISIT-30: which visit, when and where. A booked visit brings its individual,
 * service, day and times; the times can be put right. Next opens the visit's
 * service log, which asks what was done and submits.
 */
export function AddLogForm({ options, unlogged, staffId, first, today }: { options: VisitOptions; unlogged: UnloggedVisit[]; staffId: string; first: string | null; today: string }) {
  const { lang, t, terms, f } = useWords();
  const w = t.serviceLogs;
  const id = useId();
  const start = unlogged.find((v) => v.id === first);
  const [visit, setVisit] = useState(start?.id ?? NOT_BOOKED);
  const [client, setClient] = useState("");
  const [auth, setAuth] = useState("");
  const [day, setDay] = useState(start?.start.day ?? today);
  const [from, setFrom] = useState(start?.start.time ?? "");
  const [to, setTo] = useState(start?.end.time ?? "");
  const [place, setPlace] = useState(start?.facilityId ?? "");
  const [where, setWhere] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();

  const picked = unlogged.find((v) => v.id === visit);
  const people = useMemo(() => options.clients.map((c) => ({ value: c.id, label: `${c.lastName}, ${c.firstName}${c.uci ? ` · UCI ${c.uci}` : ""}` })), [options.clients]);
  const services = options.clients.find((c) => c.id === client)?.authorizations ?? [];
  const service = services.find((a) => a.id === auth) ?? (services.length === 1 ? services[0] : undefined);
  const asksWhere = isFixed(place) && placeNeedsWords({ place, detail: null });

  function pick(next: string) {
    setVisit(next);
    const v = unlogged.find((x) => x.id === next);
    setDay(v?.start.day ?? today);
    setFrom(v?.start.time ?? "");
    setTo(v?.end.time ?? "");
    setPlace(v?.facilityId ?? "");
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    const clientId = picked?.client.id ?? client;
    const authorizationId = picked?.authorizationId ?? service?.id;
    if (!clientId || !authorizationId || !place) return;
    startSending(async () => {
      const result = await withDeadline(
        addServiceLog({
          visitId: picked?.id ?? null,
          clientId,
          authorizationId,
          staffId,
          day,
          start: from,
          end: to,
          location: isFixed(place) ? { place, detail: asksWhere ? where.trim() || null : null } : { place: "facility", facilityId: place },
        }),
      ).catch((err: unknown) => ({ error: failedWords(err, t.outbox) }));
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-page">
      <FormSection id={`${id}-visit`} title={w.visit}>
        {unlogged.length > 0 && (
          <Fieldset>
            <FieldsetLegend className="sr-only">{w.visit}</FieldsetLegend>
          <div className="flex flex-col gap-2">
            {[
              ...unlogged.map((v) => ({ value: v.id, title: `${clientName(v.client)}, ${f.dayTime(v.start, today)}`, text: `${v.serviceName}. ${w.booked}` })),
              { value: NOT_BOOKED, title: w.notBooked, text: w.notBookedText },
            ].map((o) => (
              <SelectableCard key={o.value} name="visit" value={o.value} checked={visit === o.value} onChange={() => pick(o.value)}>
                        <CardBody className="flex-row items-center gap-3 p-1">
                          {visit === o.value ? <CircleCheck aria-hidden className="ml-2 size-5 shrink-0 text-primary" /> : <Circle aria-hidden className="ml-2 size-5 shrink-0 text-secondary" />}
                          <span className="flex flex-col">
                            <span className="font-semibold">{o.title}</span>
                            <span className="text-sm text-secondary">{o.text}</span>
                          </span>
                        </CardBody>
                      </SelectableCard>
            ))}
          </div>
          </Fieldset>
        )}
        {!picked && (
          <FieldPair>
            <PickField
              label={t.book.client}
              items={people}
              value={client}
              onPick={(next) => {
                setClient(next);
                setAuth("");
              }}
              placeholder={t.book.clientPlaceholder}
              empty={t.book.clientEmpty}
            />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${id}-service`} className="font-semibold">{w.service}</Label>
              <NativeSelect id={`${id}-service`} size="lg" value={service?.id ?? ""} onChange={(e) => setAuth(e.target.value)} disabled={!client} required>
                {!service && <option value="">{client ? w.chooseService : t.book.chooseClientFirst}</option>}
                {services.map((a) => (
                  <option key={a.id} value={a.id}>{a.serviceName}</option>
                ))}
              </NativeSelect>
            </div>
          </FieldPair>
        )}
      </FormSection>

      <FormSection id={`${id}-when`} title={t.book.when}>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Field className="max-sm:col-span-2">
            <FieldLabel id={`${id}-day`}>{t.book.date}</FieldLabel>
            <DateField mode="pick" lang={lang} name="day" labelledBy={`${id}-day`} value={day} onValueChange={setDay} max={today} required size="lg" />
          </Field>
          <Field>
            <FieldLabel>{w.timeIn}</FieldLabel>
            <FieldControl render={<Input type="time" size="lg" />} value={from} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFrom(e.target.value)} required />
          </Field>
          <Field>
            <FieldLabel>{w.timeOut}</FieldLabel>
            <FieldControl render={<Input type="time" size="lg" />} value={to} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTo(e.target.value)} required />
          </Field>
        </div>
        <p className="text-sm text-secondary">{w.typed}</p>
      </FormSection>

      <FormSection id={`${id}-where`} title={t.book.where}>
        <FieldPair>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-place`} className="font-semibold">{t.submit.location}</Label>
            <NativeSelect id={`${id}-place`} size="lg" value={place} onChange={(e) => setPlace(e.target.value)} required>
              <option value="" disabled>{t.submit.chooseLocation}</option>
              {options.facilities.map((x) => (
                <option key={x.id} value={x.id}>{x.name}</option>
              ))}
              {FIXED.map((p) => (
                <option key={p} value={p}>{terms.serviceLogPlace[p]}</option>
              ))}
            </NativeSelect>
          </div>
          {asksWhere && (
            <Field>
              <FieldLabel className="font-semibold">{place === "other" ? t.submit.whereOther : t.submit.whereCommunity}</FieldLabel>
              <FieldControl render={<Input size="lg" />} value={where} maxLength={SERVICE_LOG_PLACE_DETAIL_MAX} autoComplete="off" onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWhere(e.target.value)} />
            </Field>
          )}
        </FieldPair>
      </FormSection>

      {error && <Alert role="alert" color="error" variant="soft">{error}</Alert>}
      <FormActions>
        <Link href="/service-logs" className="btn">{t.cancel}</Link>
        <Button type="submit" color="primary" loading={sending}>{w.next}</Button>
      </FormActions>
    </form>
  );
}
