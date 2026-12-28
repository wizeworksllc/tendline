"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { Button, Field, FieldControl, FieldLabel, FieldStatus, Label, NativeSelect } from "@wizeworks/silicaui-react";
import { SERVICE_LOG_PLACE_DETAIL_MAX, SERVICE_LOG_PLACES, type ServiceLogPlace, type UnloggedVisit, type VisitOptions } from "@tendline/contracts";
import { placeNeedsWords } from "@tendline/domain";
import { DateField } from "@tendline/ui/date-field";
import { FormModalBody, FormModalFoot, useFormModal } from "@tendline/ui/form-modal";
import { visitCostWords } from "@tendline/i18n";
import { LogTemplate } from "@tendline/ui/log-template";
import { CostsDraft, useCostDraft } from "@tendline/ui/visit-costs";
import { useWords } from "@/components/lang";
import { PickField } from "@/components/pick-field";
import { FieldPair, FormSection } from "@/components/record-parts";
import { addPastVisit } from "@/app/visits/actions";
import { clientName } from "@/lib/format";
import { visitHref, type AddVisitStart } from "@/lib/visits";
import { failedWords, withDeadline } from "@/lib/settle";

type FixedPlace = Exclude<ServiceLogPlace, "facility">;
const FIXED = SERVICE_LOG_PLACES.filter((p): p is FixedPlace => p !== "facility");
const isFixed = (v: string): v is FixedPlace => (FIXED as readonly string[]).includes(v);
const NOT_BOOKED = "new";

/**
 * VISIT-30, D-152, D-169: a visit that already happened and nobody checked into: which visit, when and where. A booked visit brings its
 * individual, service, day and times; the times can be put right. Next shows
 * the visit beside the list, where its service log is written and submitted. `choice`: whether it is still to come.
 */
export function PastForm({ choice, client, setClient, options, unlogged, staffId, start, today }: { choice: ReactNode; client: string; setClient: (id: string) => void; options: VisitOptions; unlogged: UnloggedVisit[]; staffId: string; start: AddVisitStart; today: string; }) {
  const router = useRouter();
  const { lang, t, terms, f } = useWords();
  const w = t.serviceLogs;
  const id = useId();
  const first = unlogged.find((v) => v.id === start.visit);
  const [visit, setVisit] = useState(first?.id ?? NOT_BOOKED);
  const [auth, setAuth] = useState(first?.authorizationId ?? "");
  const [day, setDay] = useState(first?.start.day ?? today);
  const [from, setFrom] = useState(first?.start.time ?? "");
  const [to, setTo] = useState(first?.end.time ?? "");
  const [place, setPlace] = useState(start.facility ?? first?.facilityId ?? "");
  const [where, setWhere] = useState("");
  /** Next was pressed: what is still empty is marked. */
  const [tried, setTried] = useState(false);
  /** The log is made; only its miles and expenses may still be left to save. */
  const made = useRef<string | null>(null);
  const draft = useCostDraft(null, lang);
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();
  const { leave } = useFormModal(() => draft.typed() || (made.current === null && (where !== "" || (!first && (from !== "" || to !== "")))));

  // The person's individuals with an open authorization, and those with a booked visit that has no log.
  const people = useMemo(() => {
    const all = new Map<string, { id: string; firstName: string; lastName: string; uci: string | null }>();
    for (const c of options.clients) if (!start.center || c.authorizations.some((a) => a.regionalCenterId === start.center)) all.set(c.id, c);
    for (const v of unlogged) if (!all.has(v.client.id) && (!start.center || v.regionalCenterId === start.center)) all.set(v.client.id, v.client);
    return [...all.values()].map((c) => ({ value: c.id, label: `${c.lastName}, ${c.firstName}${c.uci ? ` · UCI ${c.uci}` : ""}` })).sort((a, b) => a.label.localeCompare(b.label, lang));
  }, [options.clients, unlogged, start.center, lang]);
  const booked = unlogged.filter((v) => (client ? v.client.id === client : people.some((p) => p.value === v.client.id)));
  const picked = booked.find((v) => v.id === visit);
  const services = picked
    ? [{ id: picked.authorizationId, name: picked.serviceName, kind: picked.kind, left: null }]
    : (options.clients.find((c) => c.id === client)?.authorizations ?? []).filter((a) => !start.center || a.regionalCenterId === start.center).map((a) => ({ id: a.id, name: a.serviceName, kind: a.kind, left: f.units(a.unitsLeft, a.unit) }));
  const service = services.find((a) => a.id === auth) ?? (services.length === 1 ? services[0] : undefined);
  const asksWhere = isFixed(place) && placeNeedsWords({ place, detail: null });
  const minutes = from && to && to > from ? (Number(to.slice(0, 2)) - Number(from.slice(0, 2))) * 60 + Number(to.slice(3)) - Number(from.slice(3)) : null;
  const length = [minutes ? `${f.duration(minutes)}.` : "", service?.left ? `${w.left(service.left)}.` : ""].filter(Boolean).join(" ");
  const named = (v: UnloggedVisit) => `${f.label(f.shortDay(v.start.day))}, ${f.clockRange(v.start.time, v.end.time)}`;

  function pick(next: string) {
    setVisit(next);
    const v = unlogged.find((x) => x.id === next);
    if (!v) return;
    setClient(v.client.id);
    setAuth(v.authorizationId);
    setDay(v.start.day);
    setFrom(v.start.time);
    setTo(v.end.time);
    if (v.facilityId) setPlace(v.facilityId);
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!client || !service || !place || (asksWhere && !where.trim()) || !draft.settle()) return;
    startSending(async () => {
      const result = made.current ? { id: made.current, error: null } : await withDeadline(
        addPastVisit({
          visitId: picked?.id ?? null,
          clientId: client,
          authorizationId: service.id,
          staffId,
          day,
          start: from,
          end: to,
          location: isFixed(place) ? { place, detail: asksWhere ? where.trim() : null } : { place: "facility", facilityId: place },
        }),
      ).catch((err: unknown) => ({ id: null, error: failedWords(err, t.outbox) }));
      if (result.id === null) return setError(result.error);
      made.current = result.id;
      const unsent = await draft.save(result.id);
      if (unsent) return setError(visitCostWords(lang).someNotSaved(unsent));
      router.replace(visitHref(result.id), { scroll: false });
    });
  }

  return (
    <form onSubmit={send} className="flex min-h-0 flex-auto flex-col">
      <FormModalBody>
        {choice}
        <PickField
          label={t.book.client}
          items={people}
          value={client}
          onPick={(next) => {
            setClient(next);
            setVisit(NOT_BOOKED);
            setAuth("");
          }}
          placeholder={t.book.clientPlaceholder}
          empty={t.book.clientEmpty}
          size="md"
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-visit`}>{w.visit}</Label>
          <NativeSelect id={`${id}-visit`} value={picked ? visit : NOT_BOOKED} onChange={(e) => pick(e.target.value)}>
            <option value={NOT_BOOKED}>{w.notBooked}</option>
            {booked.map((v) => (
              <option key={v.id} value={v.id}>{client ? `${named(v)}, ${v.serviceName}` : `${clientName(v.client)}, ${named(v)}`}</option>
            ))}
          </NativeSelect>
          {booked[0] && !picked && <p className="field-description">{w.bookedLeft(booked.length, client ? named(booked[0]) : `${clientName(booked[0].client)}, ${named(booked[0])}`)}</p>}
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1.4fr_1fr_1fr]">
          <Field className="max-sm:col-span-2">
            <FieldLabel id={`${id}-day`}>{t.book.date}</FieldLabel>
            <DateField key={visit} mode="pick" lang={lang} name="day" labelledBy={`${id}-day`} defaultValue={day} onValueChange={setDay} max={today} required />
          </Field>
          <Field>
            <FieldLabel>{w.timeIn}</FieldLabel>
            <FieldControl type="time" value={from} onChange={(e) => setFrom(e.target.value)} required />
          </Field>
          <Field>
            <FieldLabel>{w.timeOut}</FieldLabel>
            <FieldControl type="time" value={to} onChange={(e) => setTo(e.target.value)} required />
          </Field>
        </div>
        <FieldPair>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={`${id}-place`}>{t.submit.location}</Label>
            <NativeSelect id={`${id}-place`} value={place} onChange={(e) => setPlace(e.target.value)} required>
              <option value="" disabled>{t.submit.chooseLocation}</option>
              {options.facilities.length > 0 && (
                <optgroup label={t.submit.facilities}>
                  {options.facilities.map((x) => (
                    <option key={x.id} value={x.id}>{x.name}</option>
                  ))}
                </optgroup>
              )}
              <optgroup label={t.submit.otherPlaces}>
                {FIXED.map((p) => (
                  <option key={p} value={p}>{terms.serviceLogPlace[p]}</option>
                ))}
              </optgroup>
            </NativeSelect>
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={`${id}-service`}>{w.service}</Label>
            <NativeSelect id={`${id}-service`} value={service?.id ?? ""} onChange={(e) => setAuth(e.target.value)} disabled={!client || !!picked} required>
              {!service && <option value="">{client ? w.chooseService : t.book.chooseClientFirst}</option>}
              {services.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </NativeSelect>
            {service && <LogTemplate kind={service.kind} version={service.kind ? options.logVersions[service.kind] : 0} lang={lang} />}
          </div>
          {asksWhere && (
            <Field>
              <FieldLabel>{place === "other" ? t.submit.whereOther : t.submit.whereCommunity}</FieldLabel>
              <FieldControl value={where} maxLength={SERVICE_LOG_PLACE_DETAIL_MAX} autoComplete="off" aria-invalid={(tried && !where.trim()) || undefined} onChange={(e) => setWhere(e.target.value)} />
              {tried && !where.trim() && <FieldStatus status="error" attached={false}>{t.submit.needsWhere}</FieldStatus>}
            </Field>
          )}
        </FieldPair>
        <p className="text-sm text-secondary">{[length, w.typed].filter(Boolean).join(" · ")}</p>
        <FormSection id={`${id}-costs`} title={visitCostWords(lang).title}>
          <CostsDraft draft={draft} lang={lang} trip={null} from={null} />
        </FormSection>
      </FormModalBody>
      {error && <div className="shrink-0 px-4 pb-3 sm:px-6"><PageNote role="alert" color="error">{error}</PageNote></div>}
      <FormModalFoot>
        <Button type="button" onClick={leave}>{t.cancel}</Button>
        <Button type="submit" color="primary" loading={sending}>{w.next}</Button>
      </FormModalFoot>
    </form>
  );
}
