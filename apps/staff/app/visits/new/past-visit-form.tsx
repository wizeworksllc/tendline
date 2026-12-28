"use client";

import { PageNote } from "@tendline/ui/page-note";
import { startTransition, useActionState, useId, useMemo, useState, type ReactNode } from "react";
import { Button, Combobox, EmptyState, Field, FieldControl, FieldLabel, FieldStatus, Label, NativeSelect } from "@wizeworks/silicaui-react";
import {
  SERVICE_LOG_PLACE_DETAIL_MAX,
  SERVICE_LOG_PLACES,
  type NoteAnswer,
  type NoteAnswers,
  type ServiceLogLocationInput,
  type ServiceLogPlace,
  type ServiceLogTemplate,
  type TypedServiceLogInput,
  type UnloggedVisit,
  type VisitOptions,
} from "@tendline/contracts";
import { logDetails, placeNeedsWords, unfinishedLogFields } from "@tendline/domain";
import { visitCostWords } from "@tendline/i18n";
import { guardAction } from "@tendline/ui/app-updated";
import { CostsDraft, useCostDraft } from "@tendline/ui/visit-costs";
import { FormModalBody, FormModalFoot, useFormModal } from "@tendline/ui/form-modal";
import { LogTemplate } from "@tendline/ui/log-template";
import { DateField } from "@tendline/ui/date-field";
import { useMoveOn } from "@/components/view-panel";
import { FieldPair, FormSection } from "@/components/record-parts";
import { TemplateLink } from "@/components/template-link";
import { useWords } from "@/components/lang";
import { initialFormState } from "@/lib/form-state";
import { logTemplateHref, openLogHref, type AddLogStart } from "@/lib/service-logs";
import { addServiceLog, type AddedLog } from "../log-actions";
import { LogField } from "./log-field";

type FixedPlace = Exclude<ServiceLogPlace, "facility">;
const FIXED = SERVICE_LOG_PLACES.filter((p): p is FixedPlace => p !== "facility");
const isFixed = (v: string): v is FixedPlace => (FIXED as readonly string[]).includes(v);
const NOT_BOOKED = "new";

interface Service {
  id: string;
  name: string;
  kind: ServiceLogTemplate["service"] | null;
  left: { units: number; unit: UnloggedVisit["unit"] } | null;
}

/**
 * VISIT-30, D-169: the half of Add visit for one that already happened: its times are typed and its service log is written here. A booked visit nobody checked into
 * brings its service, day and times; else the person gives them. Under the line, the service's own form.
 * Everything typed stays until the save works, and closing asks first. Saved, the log opens in the side panel; saved without
 * submitting, its consultant finishes it.
 */
export function PastVisitForm({
  options,
  unlogged,
  templates,
  start,
  today,
  canEditTemplate,
  onWho,
  choice,
}: {
  options: VisitOptions;
  unlogged: UnloggedVisit[];
  templates: ServiceLogTemplate[];
  start: AddLogStart;
  today: string;
  canEditTemplate: boolean;
  onWho: (who: { client: string; staff: string }) => void;
  choice: ReactNode;
}) {
  const { lang, t, terms, f } = useWords();
  const w = t.serviceLogs.form;
  const page = t.visits.page.form;
  const id = useId();
  const moveOn = useMoveOn();
  const draft = useCostDraft(null, lang);
  const add = async (prev: AddedLog, form: FormData): Promise<AddedLog> => {
    // Made already: only its miles and expenses are left to save.
    const next = prev.made ? { ...prev, error: null } : await addServiceLog(prev, form);
    if (!next.made || next.error) return next;
    const unsent = await draft.save(next.made);
    if (unsent) return { ...next, error: visitCostWords(lang).someNotSaved(unsent) };
    moveOn(openLogHref(next.made));
    return next;
  };
  const [state, run, pending] = useActionState(guardAction(add), initialFormState as AddedLog);
  const first = unlogged.find((v) => v.id === start.visit);
  const [client, setClient] = useState(first?.client.id ?? start.client ?? "");
  const [staff, setStaff] = useState(first?.staff.id ?? start.staff ?? "");
  const [visit, setVisit] = useState(first?.id ?? NOT_BOOKED);
  const [day, setDay] = useState(first?.start.day ?? today);
  const [from, setFrom] = useState(first?.start.time ?? "");
  const [to, setTo] = useState(first?.end.time ?? "");
  const [auth, setAuth] = useState(first?.authorizationId ?? "");
  const [place, setPlace] = useState(start.facility ?? first?.facilityId ?? "");
  const [where, setWhere] = useState("");
  const [answers, setAnswers] = useState<NoteAnswers>({});
  /** Submit was pressed: what is still empty is marked. */
  const [tried, setTried] = useState(false);
  const typed = Object.keys(answers).length > 0 || where !== "" || (!first && (from !== "" || to !== ""));
  const { leave } = useFormModal(() => (typed && !state.made) || (draft.typed() && !(state.made && !state.error)));

  // The individuals with an open authorization, and those with a booked visit that has no log.
  const people = useMemo(() => {
    const all = new Map<string, { id: string; firstName: string; lastName: string; uci: string | null }>();
    for (const c of options.clients) if (!start.center || c.authorizations.some((a) => a.regionalCenterId === start.center)) all.set(c.id, c);
    for (const v of unlogged) if (!all.has(v.client.id) && (!start.center || v.regionalCenterId === start.center)) all.set(v.client.id, v.client);
    return [...all.values()].map((c) => ({ value: c.id, label: `${c.lastName}, ${c.firstName}${c.uci ? ` · UCI ${c.uci}` : ""}` })).sort((a, b) => a.label.localeCompare(b.label, lang));
  }, [options.clients, unlogged, start.center, lang]);
  const booked = unlogged.filter((v) => v.client.id === client && (!staff || v.staff.id === staff || v.id === visit));
  const picked = booked.find((v) => v.id === visit);
  const services: Service[] = picked
    ? [{ id: picked.authorizationId, name: picked.serviceName, kind: picked.kind, left: null }]
    : (options.clients.find((c) => c.id === client)?.authorizations ?? [])
        .filter((a) => !start.center || a.regionalCenterId === start.center)
        .map((a) => ({ id: a.id, name: a.serviceName, kind: a.kind, left: { units: a.unitsLeft, unit: a.unit } }));
  const service = services.find((s) => s.id === auth) ?? (services.length === 1 ? services[0] : undefined);
  const form = templates.find((x) => x.service === service?.kind) ?? { version: 0, fields: templates.find((x) => x.version === 0)?.fields ?? null };
  const fields = service ? (form.fields ?? []) : [];

  const details = logDetails(Object.fromEntries(fields.flatMap((x) => (answers[x.key] === undefined ? [] : [[x.key, answers[x.key]!]]))));
  const unfinished = tried ? new Set(unfinishedLogFields(fields, details).map((x) => x.key)) : new Set<string>();
  const needsWords = isFixed(place) && placeNeedsWords({ place, detail: null });
  const location: ServiceLogLocationInput | null = !place ? null : isFixed(place) ? { place, detail: needsWords ? where.trim() || null : null } : { place: "facility", facilityId: place };

  function answer(key: string, value: NoteAnswer | undefined) {
    setAnswers((now) => {
      const next = { ...now };
      if (value === undefined) delete next[key];
      else next[key] = value;
      return next;
    });
  }

  function pickVisit(next: string) {
    setVisit(next);
    const v = booked.find((x) => x.id === next);
    if (!v) return;
    setStaff(v.staff.id);
    setAuth(v.authorizationId);
    setDay(v.start.day);
    setFrom(v.start.time);
    setTo(v.end.time);
    if (v.facilityId) setPlace(v.facilityId);
  }

  function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const submitting = submitter?.value !== "save";
    if (!service || !location || !draft.settle()) return;
    if (submitting) {
      setTried(true);
      const left = unfinishedLogFields(fields, details);
      if (left[0] || (needsWords && !where.trim())) {
        document.getElementById(needsWords && !where.trim() ? `${id}-where` : `log-${left[0]!.key}`)?.scrollIntoView({ block: "center" });
        return;
      }
    }
    const log: TypedServiceLogInput = { visitId: picked?.id ?? null, clientId: client, authorizationId: service.id, staffId: staff, day, start: from, end: to, location, details, submit: submitting };
    const data = new FormData();
    data.set("log", JSON.stringify(log));
    startTransition(() => run(data));
  }

  if (!people.length) {
    return (
      <FormModalBody>
        {choice}
        <EmptyState title={w.noOne} description={w.noOneText} />
      </FormModalBody>
    );
  }
  const minutes = from && to && to > from ? (Number(to.slice(0, 2)) - Number(from.slice(0, 2))) * 60 + Number(to.slice(3)) - Number(from.slice(3)) : null;
  const length = [minutes ? `${f.duration(minutes)}.` : "", service?.left ? `${w.left(f.units(service.left.units, service.left.unit))}.` : ""].filter(Boolean).join(" ");
  return (
    <form onSubmit={send} className="flex min-h-0 flex-auto flex-col">
      <FormModalBody>
        {choice}
        <FieldPair>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label id={`${id}-client`}>{t.visits.dialogs.client}</Label>
            <Combobox
              items={people}
              value={people.find((p) => p.value === client) ?? null}
              onValueChange={(next) => {
                const now = (next as { value: string } | null)?.value ?? "";
                setClient(now);
                onWho({ client: now, staff });
                setVisit(NOT_BOOKED);
                setAuth("");
              }}
              placeholder={t.visits.dialogs.clientPlaceholder}
              emptyMessage={t.visits.dialogs.clientEmpty}
              aria-labelledby={`${id}-client`}
              required
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={`${id}-staff`}>{t.visits.dialogs.consultant}</Label>
            <NativeSelect id={`${id}-staff`} value={staff} onChange={(e) => { setStaff(e.target.value); onWho({ client, staff: e.target.value }); if (picked && picked.staff.id !== e.target.value) setVisit(NOT_BOOKED); }} required>
              <option value="">{w.chooseConsultant}</option>
              {picked && !options.staff.some((s) => s.id === picked.staff.id) && <option value={picked.staff.id}>{picked.staff.name}</option>}
              {options.staff.map((s) => (
                <option key={s.id} value={s.id}>{s.name}, {s.title}</option>
              ))}
            </NativeSelect>
          </div>
        </FieldPair>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-visit`}>{w.visit}</Label>
          <NativeSelect id={`${id}-visit`} value={picked ? visit : NOT_BOOKED} onChange={(e) => pickVisit(e.target.value)} disabled={!client}>
            <option value={NOT_BOOKED}>{page.notBooked}</option>
            {booked.map((v) => (
              <option key={v.id} value={v.id}>{page.booked(`${f.label(f.shortDay(v.start.day))}, ${f.clockRange(v.start.time, v.end.time)}`)}</option>
            ))}
          </NativeSelect>
          {picked && <p className="field-description">{page.notInList}</p>}
          {booked[0] && !picked && <p className="field-description">{w.bookedLeft(booked.length, `${f.shortDay(booked[0].start.day)}, ${f.clock(booked[0].start.time)}`)}</p>}
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1.4fr_1fr_1fr]">
          <Field className="max-sm:col-span-2">
            <FieldLabel id={`${id}-day`}>{w.day}</FieldLabel>
            <DateField key={visit} mode="pick" lang={lang} name="day" labelledBy={`${id}-day`} defaultValue={day} max={today} onValueChange={setDay} required />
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
            <Label htmlFor={`${id}-place`}>{page.tookPlace}</Label>
            <NativeSelect id={`${id}-place`} value={place} onChange={(e) => setPlace(e.target.value)} required>
              <option value="" disabled>{w.chooseLocation}</option>
              {options.facilities.length > 0 && (
                <optgroup label={w.facilities}>
                  {options.facilities.map((x) => (
                    <option key={x.id} value={x.id}>{x.name}</option>
                  ))}
                </optgroup>
              )}
              <optgroup label={w.otherPlaces}>
                {FIXED.map((p) => (
                  <option key={p} value={p}>{terms.serviceLogPlace[p]}</option>
                ))}
              </optgroup>
            </NativeSelect>
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={`${id}-service`}>{page.service}</Label>
            <NativeSelect id={`${id}-service`} value={service?.id ?? ""} onChange={(e) => setAuth(e.target.value)} disabled={!client || !!picked} required>
              {!service && <option value="">{client ? w.chooseService : w.chooseIndividual}</option>}
              {services.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </NativeSelect>
          </div>
          {needsWords && (
            <Field id={`${id}-where`} className="@lg:col-span-2">
              <FieldLabel>{place === "other" ? w.whereOther : w.whereCommunity}</FieldLabel>
              <FieldControl value={where} maxLength={SERVICE_LOG_PLACE_DETAIL_MAX} autoComplete="off" aria-invalid={(tried && !where.trim()) || undefined} onChange={(e) => setWhere(e.target.value)} />
              {tried && !where.trim() && <FieldStatus status="error" attached={false}>{w.whereNeeded}</FieldStatus>}
            </Field>
          )}
        </FieldPair>
        <p className="text-sm text-secondary">{[length, page.typed].filter(Boolean).join(" ")}</p>

        {service && (
          <FormSection id={`${id}-log`} title={t.serviceLogs.one} action={canEditTemplate && <TemplateLink href={logTemplateHref(service.kind)} label={t.serviceLogs.editTemplate} newTab />}>
            <div className="flex flex-col gap-4">
              <LogTemplate kind={service.kind} version={form.version} lang={lang} />
              {fields.map((x) => (
                <LogField key={x.key} field={x} value={answers[x.key]} missing={unfinished.has(x.key)} onChange={(v) => answer(x.key, v)} />
              ))}
            </div>
          </FormSection>
        )}
        <FormSection id={`${id}-costs`} title={visitCostWords(lang).title}>
          <CostsDraft draft={draft} lang={lang} trip={null} from={null} />
        </FormSection>
      </FormModalBody>
      {state.error && <PageNote role="alert" color="error" className="mx-4 mb-3 shrink-0 sm:mx-6">{state.error}</PageNote>}
      <FormModalFoot>
        <Button type="button" onClick={leave}>{t.common.cancel}</Button>
        <Button type="submit" value="save" disabled={pending}>{w.save}</Button>
        <Button type="submit" value="send" color="primary" loading={pending}>{w.submit}</Button>
      </FormModalFoot>
    </form>
  );
}
