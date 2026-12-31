"use client";

import { useId, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import {
  AlertContent,
  AlertDescription,
  AlertTitle,
  Button,
  Checkbox,
  CheckboxGroup,
  CheckboxOption,
  Combobox,
  EmptyState,
  Field,
  FieldControl,
  FieldLabel,
  FieldStatus,
  Fieldset,
  FieldsetLegend,
  Label,
  NativeSelect,
  RadioGroup,
  RadioOption,
} from "@wizeworks/silicaui-react";
import {
  SERIES_ENDS,
  SERIES_EVERY,
  SERIES_MAX_WEEKS,
  SERVICE_LOG_PLACE_DETAIL_MAX,
  SERVICE_LOG_PLACES,
  STANDARD_LOG_FIELDS,
  VISIT_CHANGE_SCOPES,
  VISIT_GROUP_SCOPES,
  WEEKDAYS,
  type BookedVisit,
  type LocalTime,
  type NoteAnswer,
  type NoteAnswers,
  type SeriesEnd,
  type SeriesEvery,
  type ServiceLogLocationInput,
  type ServiceLogPlace,
  type VisitChangeScope,
  type VisitDetail,
  type VisitGroupScope,
  type VisitOptions,
  type Weekday,
} from "@tendline/contracts";
import { logAnswers, logDetails, placeNeedsWords } from "@tendline/domain";
import { fieldFormat, terms as termsOf, visitCostsTitle, visitCostWords, visitFormWords, type Lang } from "@tendline/i18n";
import { ClientTimes } from "../week-hours/client-times";
import { FacilityOpen } from "../week-hours/facility-open";
import { DateField } from "../date-field/date-field";
import { FormModalBody, FormModalFoot, useFormModal } from "../form-modal/form-modal";
import { LogTemplate } from "../log-template/log-template";
import { PageNote } from "../page-note/page-note";
import { FieldPair, FormSection } from "../record-parts/record-parts";
import { CostAdd, CostsDraft, useCostDraft } from "../visit-costs/visit-costs";
import { GroupForm } from "./group-form";
import { LogField } from "./log-field";
import type { VisitAnswer, VisitSend } from "./payload";

type FixedPlace = Exclude<ServiceLogPlace, "facility">;
const FIXED = SERVICE_LOG_PLACES.filter((p): p is FixedPlace => p !== "facility" && p !== "home");
const isFixed = (v: string): v is FixedPlace => (SERVICE_LOG_PLACES as readonly string[]).includes(v) && v !== "facility";

type Client = VisitOptions["clients"][number];

/** The options, with the visit's own individual and service even when they can't be booked again. */
function clientsWith(options: VisitOptions, visit: VisitDetail | null): Client[] {
  if (!visit) return options.clients;
  const own: Client = options.clients.find((c) => c.id === visit.client.id) ?? { ...visit.client, facilityId: null, homeOnFile: true, authorizations: [], times: [] };
  const a = visit.authorization;
  const authorizations = own.authorizations.some((x) => x.id === a.id)
    ? own.authorizations
    : [{ id: a.id, number: a.number, serviceId: visit.group?.serviceId ?? "", serviceName: visit.service.name, unit: visit.service.unit, startDate: a.startDate, endDate: a.endDate, unitsLeft: Math.max(0, a.unitsApproved - a.unitsUsed), unitsPeriod: a.unitsPeriod, kind: visit.service.kind, regionalCenterId: null, facilityId: null }, ...own.authorizations];
  return [...options.clients.filter((c) => c.id !== own.id), { ...own, authorizations }];
}

/** Where a visit is now: its exact location, or, for one booked before there was one, the nearest to what was booked. */
function placeOf(visit: VisitDetail): { place: string; where: string } {
  const at = visit.serviceLogLocation;
  if (at) return { place: at.facility?.id ?? at.place, where: at.detail ?? "" };
  return { place: visit.facility?.id ?? (visit.location === "home" ? "home" : "community_outing"), where: "" };
}

export interface VisitFormProps {
  lang: Lang;
  options: VisitOptions;
  /** The visit to edit. Null: a new one. */
  visit: VisitDetail | null;
  /** What a new visit starts from: the page it was opened on fills in what it knows. */
  start?: { client?: string | undefined; staff?: string | undefined; facility?: string | undefined; day?: string | undefined };
  /** Now, on the reader's clock. */
  now: LocalTime;
  /** The person books only their own visits, so nobody is asked who makes it. */
  self?: string | undefined;
  /** The template in Settings, for those who may change it. */
  templateLink?: ((kind: VisitDetail["service"]["kind"]) => ReactNode) | undefined;
  /** Whether that visit can be opened by the reader, and where. */
  openHref: (booked: BookedVisit) => string | null;
  send: (what: VisitSend) => Promise<VisitAnswer>;
  /** The words for a send that never came back. */
  failed: (error: unknown) => string;
  /** Everything is saved. `close`: back to the page behind. */
  onSaved: (saved: { id: string; made: number; day: string }, close: () => void) => void;
  /** At the foot's left: another thing to do with this visit. */
  footStart?: ReactNode;
}

/**
 * VISIT-37 (D-170): the one form for a visit, in the office and the consultant app, to add one or to edit one, still to
 * come or over. The same fields in the same order every time, and its service log always in it: the service picks the
 * template, and the log may stay empty until the visit. Saving never submits the log; that is done on the visit.
 */
export function VisitForm({ lang, options, visit, start = {}, now, self, templateLink, openHref, send, failed, onSaved, footStart }: VisitFormProps) {
  const w = visitFormWords(lang);
  const f = fieldFormat(lang);
  const terms = termsOf(lang);
  const id = useId();
  const clients = useMemo(() => clientsWith(options, visit), [options, visit]);
  const people = useMemo(
    () => clients.map((c) => ({ value: c.id, label: `${c.lastName}, ${c.firstName}${c.uci ? ` · UCI ${c.uci}` : ""}` })).sort((a, b) => a.label.localeCompare(b.label, lang)),
    [clients, lang],
  );
  const usual = (c: string) => start.facility ?? clients.find((x) => x.id === c)?.facilityId ?? "home";
  const [first] = useState(() => {
    const client = visit?.client.id ?? start.client ?? "";
    return {
      client,
      staff: visit?.staff.id ?? self ?? start.staff ?? "",
      auth: visit?.authorization.id ?? "",
      day: visit?.scheduledStart.day ?? start.day ?? now.day,
      from: visit?.scheduledStart.time ?? "",
      to: visit?.scheduledEnd.time ?? "",
      ...(visit ? placeOf(visit) : { place: usual(client), where: "" }),
      answers: visit ? logAnswers(visit.serviceLogDetails) : ({} as NoteAnswers),
    };
  });
  const [v, setV] = useState(first);
  const [placeSet, setPlaceSet] = useState(visit !== null);
  const [many, setMany] = useState(false);
  // VISIT-38 (D-180): several individuals at one location, or, on a visit of such a day, the whole day.
  const [several, setSeveral] = useState(false);
  const [dayScope, setDayScope] = useState<VisitGroupScope>("one");
  const [scope, setScope] = useState<VisitChangeScope>("one");
  const [days, setDays] = useState<string[] | null>(null);
  const [every, setEvery] = useState<SeriesEvery>(1);
  const [ends, setEnds] = useState<SeriesEnd>("until");
  const [until, setUntil] = useState("");
  const [count, setCount] = useState("4");
  const [asked, setAsked] = useState<{ warning?: string; booked?: BookedVisit; error?: string }>({});
  const [acknowledge, setAcknowledge] = useState(false);
  const [different, setDifferent] = useState(false);
  const [tried, setTried] = useState(false);
  const [sending, startSending] = useTransition();
  const draft = useCostDraft(visit, lang);
  /** The visit is saved; only its miles and expenses are left. */
  const saved = useRef<{ id: string; made: number; day: string } | null>(null);
  const answers = useRef<HTMLDivElement>(null);
  const changed = many || several || JSON.stringify(v) !== JSON.stringify(first);
  const { leave, close } = useFormModal(() => (changed && !saved.current) || draft.typed());

  /** Something the API was asked about changed, so what it answered no longer counts. */
  function set(next: Partial<typeof first>) {
    setV((x) => ({ ...x, ...next }));
    setAsked({});
    setAcknowledge(false);
    setDifferent(false);
  }
  function answer(key: string, value: NoteAnswer | undefined) {
    setV((x) => {
      const next = { ...x.answers };
      if (value === undefined) delete next[key];
      else next[key] = value;
      return { ...x, answers: next };
    });
  }

  if (!people.length) {
    return (
      <FormModalBody>
        <EmptyState title={w.noOne} description={w.noOneText} />
      </FormModalBody>
    );
  }

  const typedTimes = visit?.checkInMethod === "typed";
  const severalBox = !visit && (
    <div className="flex flex-col gap-1 max-sm:py-2">
      <Checkbox checked={several} onChange={(e) => { setSeveral(e.target.checked); setMany(false); set({}); }} color="primary" aria-describedby={`${id}-several`}>
        {w.several}
      </Checkbox>
      <p id={`${id}-several`} className="field-description ps-7">{w.severalHint}</p>
    </div>
  );
  const dayChoice = visit?.group && !typedTimes && (
    <Fieldset>
      <FieldsetLegend>{w.which}</FieldsetLegend>
      <RadioGroup value={dayScope} onValueChange={(x) => setDayScope(x as VisitGroupScope)} color="primary" className="flex-row flex-wrap gap-x-5 gap-y-1">
        {VISIT_GROUP_SCOPES.map((s) => (
          <RadioOption key={s} value={s} className="max-sm:min-h-11">{s === "one" ? w.scopeOne : w.scopeDay(visit.group!.visits.length)}</RadioOption>
        ))}
      </RadioGroup>
      <p className="field-description">{w.scopeHint}</p>
    </Fieldset>
  );
  if (several || dayScope === "day") {
    return <GroupForm lang={lang} options={options} visit={dayScope === "day" ? visit : null} start={start} now={now} self={self} top={severalBox || dayChoice} send={send} failed={failed} onSaved={onSaved} footStart={footStart} />;
  }
  const later = scope === "later";
  /** Several visits at once: each has a log of its own. */
  const each = many || later;
  const client = clients.find((c) => c.id === v.client);
  const auths = client?.authorizations ?? [];
  const auth = auths.find((a) => a.id === v.auth) ?? (auths.length === 1 ? auths[0] : undefined);
  const staff = visit && !options.staff.some((s) => s.id === visit.staff.id) ? [{ id: visit.staff.id, name: visit.staff.name, title: "" }, ...options.staff] : options.staff;
  const form = visit && auth?.id === visit.authorization.id ? visit.serviceLogForm : auth?.kind ? options.logForms[auth.kind] : { version: 0, fields: STANDARD_LOG_FIELDS.map((x) => ({ ...x })) };
  const asksWhere = isFixed(v.place) && placeNeedsWords({ place: v.place, detail: null });
  const facility = options.facilities.find((x) => x.id === v.place);
  const over = !each && v.day !== "" && v.to !== "" && `${v.day}T${v.to}` <= `${now.day}T${now.time}`;
  const weekday = v.day ? String(((new Date(`${v.day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1) : "1";
  const onDays = days ?? [weekday];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!client || !auth || !v.staff || !v.place || (asksWhere && !v.where.trim())) {
      if (asksWhere && !v.where.trim()) document.getElementById(`${id}-where`)?.scrollIntoView({ block: "center" });
      return;
    }
    if (!each && !draft.settle()) return;
    const place: ServiceLogLocationInput = isFixed(v.place) ? { place: v.place, detail: asksWhere ? v.where.trim() : null } : { place: "facility", facilityId: v.place };
    const who = { clientId: client.id, authorizationId: auth.id, staffId: v.staff, day: v.day, start: v.from, end: v.to, place, acknowledge };
    // Only the answers of this service's form: one of a service chosen before is left out.
    const details = logDetails(Object.fromEntries(form.fields.flatMap((x) => (v.answers[x.key] === undefined ? [] : [[x.key, v.answers[x.key]!]]))));
    const what: VisitSend = visit
      ? later
        ? { path: `/visits/${visit.id}`, method: "PATCH", body: { staffId: v.staff, start: v.from, end: v.to, place, acknowledge, different, scope } }
        : { path: `/visits/${visit.id}`, method: "PATCH", body: { ...who, details, different } }
      : many
        ? { path: "/visits/series", method: "POST", body: { ...who, weekdays: onDays.map((d) => Number(d) as Weekday), every, until: ends === "until" ? until || null : null, count: ends === "count" ? Number(count) || null : null } }
        : { path: "/visits", method: "POST", body: { ...who, details, different } };
    startSending(async () => {
      if (!saved.current) {
        const result = await send(what).catch((x: unknown): VisitAnswer => ({ ok: false, error: failed(x) }));
        if (!result.ok) {
          setAsked("booked" in result ? { booked: result.booked } : "warning" in result ? { warning: result.warning } : { error: result.error });
          if ("warning" in result) setAcknowledge(false);
          requestAnimationFrame(() => (document.getElementById(`${id}-booked`) ?? answers.current)?.scrollIntoView({ block: "center" }));
          return;
        }
        saved.current = { id: result.id || visit!.id, made: result.made, day: v.day };
      }
      if (!each) {
        const unsent = await draft.save(saved.current.id);
        if (unsent) return setAsked({ error: visitCostWords(lang).someNotSaved(unsent) });
      }
      onSaved(saved.current, close);
    });
  }

  const optionOf = (p: FixedPlace) => <option key={p} value={p}>{terms.serviceLogPlace[p]}</option>;
  return (
    <form onSubmit={submit} className="flex min-h-0 flex-auto flex-col">
      <FormModalBody>
        {severalBox}
        {dayChoice}
        {visit?.series && visit.series.later > 0 && !typedTimes && (
          <Fieldset>
            <FieldsetLegend>{w.which}</FieldsetLegend>
            <RadioGroup
              value={scope}
              onValueChange={(x) => {
                setScope(x as VisitChangeScope);
                set({ client: first.client, auth: first.auth, day: first.day });
              }}
              color="primary"
              className="flex-row flex-wrap gap-x-5 gap-y-1"
            >
              {VISIT_CHANGE_SCOPES.map((s) => (
                <RadioOption key={s} value={s} className="max-sm:min-h-11">{terms.visitChangeScope[s]}</RadioOption>
              ))}
            </RadioGroup>
            <p className="field-description">{w.whichHint(visit.series.later)}</p>
          </Fieldset>
        )}
        {(() => {
          const individual = (
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label id={`${id}-client`}>{w.individual}</Label>
              <Combobox
                items={people}
                value={people.find((p) => p.value === v.client) ?? null}
                onValueChange={(next) => {
                  const now = (next as { value: string } | null)?.value ?? "";
                  set({ client: now, auth: "", ...(placeSet ? {} : { place: usual(now) }) });
                }}
                placeholder={w.individualHint}
                emptyMessage={w.noMatch}
                aria-labelledby={`${id}-client`}
                disabled={later || typedTimes}
                required
              />
            </div>
          );
          if (self) return individual;
          return (
            <FieldPair>
              {individual}
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor={`${id}-staff`}>{w.consultant}</Label>
                <NativeSelect id={`${id}-staff`} value={v.staff} onChange={(e) => set({ staff: e.target.value })} required>
                  {!v.staff && <option value="">{w.chooseConsultant}</option>}
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>{s.title ? `${s.name}, ${s.title}` : s.name}</option>
                  ))}
                </NativeSelect>
              </div>
            </FieldPair>
          );
        })()}
        <div className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor={`${id}-service`}>{w.service}</Label>
          <NativeSelect id={`${id}-service`} value={auth?.id ?? ""} onChange={(e) => set({ auth: e.target.value })} disabled={!client || later} aria-describedby={auth ? `${id}-ends` : undefined} required>
            {!auth && <option value="">{client ? w.chooseService : w.individualFirst}</option>}
            {auths.map((a) => (
              <option key={a.id} value={a.id}>{w.serviceOption(a.serviceName, a.number)}</option>
            ))}
          </NativeSelect>
          {auth && <p id={`${id}-ends`} className="field-description">{w.ends(f.date(auth.endDate), f.units(auth.unitsLeft, auth.unit))}</p>}
        </div>
        {client && <ClientTimes lang={lang} name={client.firstName} windows={client.times} zone={options.timesZone} range={(a, b) => f.clockRange(a, b)} />}
        <div className="flex flex-col gap-1.5">
          <div className={`grid grid-cols-2 gap-4 ${later ? "" : "sm:grid-cols-[1.4fr_1fr_1fr]"}`}>
            {!later && (
              <Field className="max-sm:col-span-2">
                <FieldLabel id={`${id}-day`}>{many ? w.firstDay : w.date}</FieldLabel>
                <DateField mode="pick" lang={lang} name="day" labelledBy={`${id}-day`} defaultValue={v.day} onValueChange={(day) => set({ day })} required />
              </Field>
            )}
            <Field>
              <FieldLabel>{w.start}</FieldLabel>
              <FieldControl type="time" value={v.from} onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ from: e.target.value })} required />
            </Field>
            <Field>
              <FieldLabel>{w.end}</FieldLabel>
              <FieldControl type="time" value={v.to} onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ to: e.target.value })} required />
            </Field>
          </div>
          {over && <p role="status" className="field-description">{w.past}</p>}
        </div>
        {asked.booked && (
          <PageNote id={`${id}-booked`} role="alert" color="warning" className="items-start!">
            <AlertContent className="gap-2">
              <AlertTitle>{w.bookedTitle}</AlertTitle>
              <AlertDescription>
                {w.bookedText(client?.firstName ?? "", asked.booked.staff.name, `${f.shortDay(asked.booked.start.day)}, ${f.clockRange(asked.booked.start.time, asked.booked.end.time)}`)}
              </AlertDescription>
              {openHref(asked.booked) && (
                <a href={openHref(asked.booked)!} target="_blank" rel="noopener" className="link link-primary self-start font-semibold">{w.openThat}</a>
              )}
              <Checkbox checked={different} onChange={(e) => setDifferent(e.target.checked)} required color="primary">{visit ? w.differentEdit : w.different}</Checkbox>
            </AlertContent>
          </PageNote>
        )}
        {!visit && (
          // slop-ok: one element with and without its frame, so the check box keeps the focus
          <div className={many ? "flex flex-col gap-4 rounded-box border border-base-300 p-4" : "flex flex-col max-sm:py-2"}>
            <Checkbox
              checked={many}
              onChange={(e) => {
                setMany(e.target.checked);
                set({});
              }}
              color="primary"
            >
              {w.repeats}
            </Checkbox>
            {many && (
              <>
                <Fieldset className="gap-2">
                  <FieldsetLegend className="sr-only">{w.onDays}</FieldsetLegend>
                  <CheckboxGroup value={onDays} onValueChange={(x) => { setDays(x); set({}); }} color="primary" className="flex-row flex-wrap gap-x-5 gap-y-2">
                    {WEEKDAYS.map((d) => (
                      <CheckboxOption key={d} value={String(d)}>{terms.weekdayShort[d]}</CheckboxOption>
                    ))}
                  </CheckboxGroup>
                </Fieldset>
                <FieldPair>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <Label htmlFor={`${id}-every`}>{w.every}</Label>
                    <NativeSelect id={`${id}-every`} value={String(every)} onChange={(e) => { setEvery(Number(e.target.value) as SeriesEvery); set({}); }}>
                      {SERIES_EVERY.map((n) => (
                        <option key={n} value={n}>{w.everyWeeks(n)}</option>
                      ))}
                    </NativeSelect>
                  </div>
                  {ends === "until" ? (
                    <Field key="until">
                      <FieldLabel id={`${id}-until`}>{w.lastDay}</FieldLabel>
                      <DateField mode="pick" lang={lang} name="until" labelledBy={`${id}-until`} defaultValue={until} min={v.day} onValueChange={(x) => { setUntil(x); set({}); }} required />
                    </Field>
                  ) : (
                    <Field key="count">
                      <FieldLabel>{w.visitCount}</FieldLabel>
                      <FieldControl inputMode="numeric" value={count} onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setCount(e.target.value); set({}); }} required />
                    </Field>
                  )}
                </FieldPair>
                <Fieldset>
                  <FieldsetLegend className="sr-only">{w.endsHow}</FieldsetLegend>
                  <RadioGroup value={ends} onValueChange={(x) => { setEnds(x as SeriesEnd); set({}); }} color="primary" className="flex-row flex-wrap gap-x-5 gap-y-1">
                    {SERIES_ENDS.map((x) => (
                      <RadioOption key={x} value={x} className="max-sm:min-h-11">{terms.seriesEnd[x]}</RadioOption>
                    ))}
                  </RadioGroup>
                  <p className="field-description">{w.upTo(SERIES_MAX_WEEKS)}</p>
                </Fieldset>
              </>
            )}
          </div>
        )}
        <FieldPair>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={`${id}-place`}>{w.location}</Label>
            <NativeSelect
              id={`${id}-place`}
              value={v.place}
              onChange={(e) => {
                setPlaceSet(true);
                set({ place: e.target.value, where: "" });
              }}
              aria-describedby={`${id}-place-hint`}
              required
            >
              {!v.place && <option value="">{w.chooseLocation}</option>}
              {optionOf("home")}
              {options.facilities.length > 0 && (
                <optgroup label={w.facilities}>
                  {options.facilities.map((x) => (
                    <option key={x.id} value={x.id}>{x.name}</option>
                  ))}
                </optgroup>
              )}
              {visit?.facility && !options.facilities.some((x) => x.id === visit.facility!.id) && <option value={visit.facility.id}>{visit.facility.name}</option>}
              <optgroup label={w.otherLocations}>{FIXED.map(optionOf)}</optgroup>
            </NativeSelect>
            <div id={`${id}-place-hint`} className="flex flex-col gap-0.5 text-sm text-secondary empty:hidden">
              {v.place === "home" && client?.homeOnFile === false && <p>{w.noHome}</p>}
              {facility && <p>{[facility.addressLine, facility.city, facility.phone].filter(Boolean).join(", ")}</p>}
              {facility && <FacilityOpen lang={lang} windows={facility.hours} zone={options.timesZone} range={(a, b) => f.clockRange(a, b)} />}
            </div>
          </div>
          {asksWhere && (
            <Field id={`${id}-where`}>
              <FieldLabel>{v.place === "other" ? w.whereOther : w.whereCommunity}</FieldLabel>
              <FieldControl value={v.where} maxLength={SERVICE_LOG_PLACE_DETAIL_MAX} autoComplete="off" aria-invalid={(tried && !v.where.trim()) || undefined} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setV((x) => ({ ...x, where: e.target.value }))} />
              {tried && !v.where.trim() && <FieldStatus status="error" attached={false}>{w.whereNeeded}</FieldStatus>}
            </Field>
          )}
        </FieldPair>
        <FormSection id={`${id}-log`} title={w.log} action={auth && templateLink?.(auth.kind)}>
          <div className="-mt-3 flex flex-col gap-4">
            <p className="text-sm text-secondary">{each ? w.logEach : w.logHint}</p>
            {auth ? <LogTemplate kind={auth.kind} version={form.version} lang={lang} /> : <p className="text-sm text-secondary">{client ? w.chooseService : w.individualFirst}</p>}
            {auth && !each && form.fields.map((x) => <LogField key={x.key} lang={lang} field={x} value={v.answers[x.key]} onChange={(next) => answer(x.key, next)} />)}
          </div>
        </FormSection>
        {!each && (
          <FormSection id={`${id}-costs`} title={visitCostsTitle({ milesPaid: options.milesPaid, trip: visit?.trip ?? null }, lang)} action={<CostAdd draft={draft} lang={lang} milesPaid={options.milesPaid} />}>
            <div className="-mt-3">
              <CostsDraft draft={draft} lang={lang} trip={visit?.trip ?? null} from={null} milesPaid={options.milesPaid} />
            </div>
          </FormSection>
        )}
        <div ref={answers} className="flex flex-col gap-3 empty:hidden">
          {asked.warning && (
            <PageNote role="alert" color="warning" className="items-start!">
              <AlertContent className="gap-2">
                <AlertTitle>{visit ? w.checkFirstEdit : w.checkFirst}</AlertTitle>
                <AlertDescription className="whitespace-pre-line">{asked.warning}</AlertDescription>
                <Checkbox checked={acknowledge} onChange={(e) => setAcknowledge(e.target.checked)} required color="primary">{visit ? w.readEdit : w.read}</Checkbox>
              </AlertContent>
            </PageNote>
          )}
          {asked.error && <PageNote role="alert" color="error">{asked.error}</PageNote>}
        </div>
      </FormModalBody>
      <FormModalFoot start={footStart}>
        <Button type="button" onClick={leave}>{w.cancel}</Button>
        <Button type="submit" color="primary" loading={sending}>{visit ? w.update : many ? w.bookMany : w.book}</Button>
      </FormModalFoot>
    </form>
  );
}
