"use client";

import { useId, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { AlertContent, AlertDescription, AlertTitle, Avatar, Button, Checkbox, Field, FieldControl, FieldLabel, Label, NativeSelect } from "@wizeworks/silicaui-react";
import { SortableList } from "@wizeworks/silicaui-dnd";
import { VISIT_GROUP_LENGTHS, VISIT_GROUP_MAX, type LocalTime, type VisitDetail, type VisitGroupInput, type VisitOptions } from "@tendline/contracts";
import { dayTimes, minutesFrom } from "@tendline/domain";
import { fieldFormat, visitFormWords, type Lang } from "@tendline/i18n";
import { Coffee, GripVertical, Lock, Plus, X } from "../../icons";
import { initials } from "../../initials";
import { DateField } from "../date-field/date-field";
import { FormModalBody, FormModalFoot, useFormModal } from "../form-modal/form-modal";
import { PageNote } from "../page-note/page-note";
import { FieldPair, FormSection } from "../record-parts/record-parts";
import type { VisitAnswer, VisitSend } from "./payload";
import { PeoplePicker, type Pickable } from "./people-picker";

type Client = VisitOptions["clients"][number];
type Auth = Client["authorizations"][number];
/** A row of the day: a visit, or a break between two. A visit that started keeps its times. */
type Row =
  | { key: string; kind: "visit"; clientId: string; authorizationId: string; minutes: number; visitId?: string; fixed?: { start: string; end: string } }
  | { key: string; kind: "break"; minutes: number };

export interface GroupFormProps {
  lang: Lang;
  options: VisitOptions;
  /** The visit opened to change its whole day; null for a new day. */
  visit: VisitDetail | null;
  start: { staff?: string | undefined; facility?: string | undefined; day?: string | undefined };
  now: LocalTime;
  self?: string | undefined;
  /** At the top: the check box that chose this form, or the choice of one visit or the day. */
  top: ReactNode;
  send: (what: VisitSend) => Promise<VisitAnswer>;
  failed: (error: unknown) => string;
  onSaved: (saved: { id: string; made: number; day: string }, close: () => void) => void;
  footStart?: ReactNode;
}

let next = 0;
const key = () => `r${(next += 1)}`;

/** The services anyone can be booked on, each once, by name. */
function servicesOf(options: VisitOptions) {
  const seen = new Map<string, { id: string; name: string; facilityId: string | null }>();
  for (const c of options.clients) for (const a of c.authorizations) if (!seen.has(a.serviceId)) seen.set(a.serviceId, { id: a.serviceId, name: a.serviceName, facilityId: a.facilityId });
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The individual's authorization for the service on the day: one that covers it, else the first. */
function authFor(c: Client, serviceId: string, day: string): Auth | undefined {
  const on = c.authorizations.filter((a) => a.serviceId === serviceId);
  return on.find((a) => a.startDate <= day && day >= a.startDate && day <= a.endDate) ?? on[0];
}

/** The rows of a day already booked: its visits in order, and a break wherever one ends before the next starts. */
function rowsOf(visit: VisitDetail): { rows: Row[]; starts: string } {
  const g = visit.group!;
  const rows: Row[] = [];
  g.visits.forEach((v, i) => {
    const gap = i > 0 ? minutesFrom(g.visits[i - 1]!.end, v.start) : 0;
    if (gap > 0) rows.push({ key: key(), kind: "break", minutes: gap });
    const started = v.status !== "scheduled";
    rows.push({ key: key(), kind: "visit", clientId: v.client.id, authorizationId: v.authorizationId, minutes: minutesFrom(v.start, v.end), visitId: v.id, ...(started ? { fixed: { start: v.start, end: v.end } } : {}) });
  });
  return { rows, starts: g.visits[0]!.start };
}

/**
 * VISIT-38 (D-180): several individuals at one location, in the office and the consultant app. One visit each, back to
 * back from the time the day starts; drag a row to change the order, change one length and the rows below move. Each
 * visit gets its own service log, written on that visit. Opened on a visit of a day, it changes the whole day.
 */
export function GroupForm({ lang, options, visit, start, now, self, top, send, failed, onSaved, footStart }: GroupFormProps) {
  const w = visitFormWords(lang);
  const f = fieldFormat(lang);
  const id = useId();
  const services = useMemo(() => servicesOf(options), [options]);
  const byId = useMemo(() => new Map(options.clients.map((c) => [c.id, c])), [options]);
  const own = visit?.group ? rowsOf(visit) : null;
  const [first] = useState(() => ({
    staff: visit?.staff.id ?? self ?? start.staff ?? "",
    service: visit?.group?.serviceId ?? "",
    place: visit?.group?.facility.id ?? start.facility ?? "",
    day: visit?.group?.day ?? start.day ?? now.day,
    starts: own?.starts ?? "08:00",
    each: 30,
    rows: own?.rows ?? ([] as Row[]),
  }));
  const [v, setV] = useState(first);
  const [asked, setAsked] = useState<{ warning?: string; error?: string }>({});
  const [acknowledge, setAcknowledge] = useState(false);
  const [sending, startSending] = useTransition();
  const answers = useRef<HTMLDivElement>(null);
  const { leave, close } = useFormModal(() => JSON.stringify(v) !== JSON.stringify(first));

  function set(change: Partial<typeof first>) {
    setV((x) => ({ ...x, ...change }));
    setAsked({});
    setAcknowledge(false);
  }

  const people = useMemo(
    () =>
      options.clients
        .filter((c) => v.service && c.authorizations.some((a) => a.serviceId === v.service))
        .map((c): Pickable => ({ id: c.id, name: `${c.lastName}, ${c.firstName}`, uci: c.uci }))
        .sort((a, b) => a.name.localeCompare(b.name, lang)),
    [options, v.service, lang],
  );
  const facility = options.facilities.find((x) => x.id === v.place);
  const times = dayTimes(v.starts || "00:00", v.rows.map((r) => ({ minutes: r.minutes, fixed: r.kind === "visit" ? r.fixed : undefined })));
  const visitsIn = v.rows.filter((r) => r.kind === "visit");
  const clash = times.some((t) => t.clash);
  const late = times.some((t) => t.late);
  const lastVisit = v.rows.findLastIndex((r) => r.kind === "visit");
  const booked = visitsIn.reduce((n, r) => n + r.minutes, 0);
  const past = !visit && v.day !== "" && v.day < now.day;
  const nameOf = (r: Row) => {
    if (r.kind === "break") return w.breakRow;
    const c = byId.get(r.clientId) ?? visit?.group?.visits.find((x) => x.client.id === r.clientId)?.client;
    return c ? `${c.firstName} ${c.lastName}` : "";
  };

  /** In the order they were ticked: the ones already in the day keep their place. */
  function pick(next: string[]) {
    const ids = new Set(next);
    const kept = v.rows.filter((r) => r.kind === "break" || ids.has(r.clientId) || r.fixed);
    const added = next
      .filter((c) => !kept.some((r) => r.kind === "visit" && r.clientId === c))
      .flatMap((c): Row[] => {
        const a = byId.get(c) && authFor(byId.get(c)!, v.service, v.day);
        return a ? [{ key: key(), kind: "visit", clientId: c, authorizationId: a.id, minutes: v.each }] : [];
      });
    set({ rows: [...kept, ...added].slice(0, VISIT_GROUP_MAX + v.rows.filter((r) => r.kind === "break").length) });
  }
  function reorder(rows: Row[]) {
    // A visit that started stays where it is in the day.
    if (rows.some((r, i) => r.kind === "visit" && r.fixed && v.rows[i]?.key !== r.key)) return;
    set({ rows });
  }
  const change = (k: string, minutes: number) => set({ rows: v.rows.map((r) => (r.key === k ? { ...r, minutes } : r)) });
  const remove = (k: string) => set({ rows: v.rows.filter((r) => r.key !== k) });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!v.staff || !v.service || !v.place || !v.day || !v.starts || !visitsIn.length || clash || late || past) return;
    const body: VisitGroupInput = {
      staffId: v.staff,
      facilityId: v.place,
      day: v.day,
      rows: v.rows.flatMap((r, i) => (r.kind === "visit" ? [{ ...(r.visitId ? { visitId: r.visitId } : {}), clientId: r.clientId, authorizationId: r.authorizationId, start: times[i]!.start, end: times[i]!.end }] : [])),
      acknowledge,
    };
    const what: VisitSend = visit?.group ? { path: `/visits/groups/${visit.group.id}`, method: "PATCH", body } : { path: "/visits/groups", method: "POST", body };
    startSending(async () => {
      const result = await send(what).catch((x: unknown): VisitAnswer => ({ ok: false, error: failed(x) }));
      if (!result.ok) {
        setAsked("warning" in result ? { warning: result.warning } : "error" in result ? { error: result.error } : { error: failed(null) });
        requestAnimationFrame(() => answers.current?.scrollIntoView({ block: "center" }));
        return;
      }
      onSaved({ id: result.id, made: result.made, day: v.day }, close);
    });
  }

  const lengths = (r: Row) => [...new Set([...VISIT_GROUP_LENGTHS, r.minutes])].sort((a, b) => a - b);
  return (
    <form onSubmit={submit} data-form-wide className="flex min-h-0 flex-auto flex-col">
      <FormModalBody>
        {top}
        <div className="@container">
          {/* Wide: the fields, and under them what each visit gets, beside the people. Narrow: the people come before the notes. */}
          <div className="grid grid-cols-1 gap-x-7 gap-y-6 @3xl:grid-cols-[21rem_minmax(0,1fr)] @3xl:grid-rows-[auto_1fr]">
            <div className="flex min-w-0 flex-col gap-4 @3xl:col-start-1 @3xl:row-start-1">
              {!self && (
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Label htmlFor={`${id}-staff`}>{w.consultant}</Label>
                  <NativeSelect id={`${id}-staff`} value={v.staff} onChange={(e) => set({ staff: e.target.value })} required>
                    {!v.staff && <option value="">{w.chooseConsultant}</option>}
                    {options.staff.map((s) => (
                      <option key={s.id} value={s.id}>{s.title ? `${s.name}, ${s.title}` : s.name}</option>
                    ))}
                  </NativeSelect>
                </div>
              )}
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor={`${id}-service`}>{w.service}</Label>
                <NativeSelect
                  id={`${id}-service`}
                  value={v.service}
                  onChange={(e) => {
                    const s = services.find((x) => x.id === e.target.value);
                    set({ service: e.target.value, place: v.place || s?.facilityId || "", rows: v.rows.filter((r) => r.kind === "break" || r.fixed) });
                  }}
                  disabled={Boolean(visit)}
                  required
                >
                  {!v.service && <option value="">{w.chooseService}</option>}
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>{s.facilityId ? w.serviceOption(s.name, options.facilities.find((x) => x.id === s.facilityId)?.name ?? "") : s.name}</option>
                  ))}
                </NativeSelect>
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor={`${id}-place`}>{w.location}</Label>
                <NativeSelect id={`${id}-place`} value={v.place} onChange={(e) => set({ place: e.target.value })} aria-describedby={`${id}-place-hint`} required>
                  {!v.place && <option value="">{w.chooseLocation}</option>}
                  {options.facilities.map((x) => (
                    <option key={x.id} value={x.id}>{x.name}</option>
                  ))}
                </NativeSelect>
                <p id={`${id}-place-hint`} className="field-description">{facility ? [facility.addressLine, facility.city].filter(Boolean).join(", ") : w.oneFacility}</p>
              </div>
              <Field>
                <FieldLabel id={`${id}-day`}>{w.date}</FieldLabel>
                <DateField mode="pick" lang={lang} name="day" labelledBy={`${id}-day`} defaultValue={v.day} onValueChange={(day) => set({ day })} required />
              </Field>
              <FieldPair>
                <Field>
                  <FieldLabel>{w.dayStarts}</FieldLabel>
                  <FieldControl type="time" value={v.starts} onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ starts: e.target.value })} required />
                </Field>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Label htmlFor={`${id}-each`}>{w.eachVisit}</Label>
                  <NativeSelect id={`${id}-each`} value={String(v.each)} onChange={(e) => set({ each: Number(e.target.value) })}>
                    {VISIT_GROUP_LENGTHS.map((n) => (
                      <option key={n} value={n}>{w.minutes(n)}</option>
                    ))}
                  </NativeSelect>
                </div>
              </FieldPair>
            </div>
            <div className="flex min-w-0 flex-col gap-2.5 @3xl:col-start-2 @3xl:row-span-2 @3xl:row-start-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <Label id={`${id}-people`}>{w.individuals}</Label>
                {visitsIn.length > 0 && lastVisit >= 0 && (
                  <span className="text-sm text-secondary">{w.dayTotal(visitsIn.length, f.duration(booked), f.clock(times[lastVisit]!.end))}</span>
                )}
              </div>
              <PeoplePicker
                lang={lang}
                people={people}
                value={visitsIn.flatMap((r) => (r.kind === "visit" ? [r.clientId] : []))}
                locked={visitsIn.flatMap((r) => (r.kind === "visit" && r.fixed ? [r.clientId] : []))}
                onChange={pick}
                disabled={!v.service}
                labelledBy={`${id}-people`}
              />
              <p className="field-description">{v.service ? (people.length ? w.onlyAuthorized : w.noneAuthorized) : w.chooseService}</p>
              {v.rows.length > 0 ? (
                <SortableList
                  items={v.rows}
                  getItemId={(r) => r.key}
                  getItemLabel={nameOf}
                  onReorder={reorder}
                  handle
                  // slop-ok: Silica's SortableList, drawn as one box with a line between rows, as on the canvas (D-180)
                  className="gap-0 divide-y divide-base-300 overflow-hidden rounded-box border border-base-300"
                  itemClassName="rounded-none border-0 p-0"
                  renderItem={(r, ctx) => {
                    const i = v.rows.indexOf(r);
                    const t = times[i]!;
                    const name = nameOf(r);
                    const fixed = r.kind === "visit" && r.fixed;
                    const c = r.kind === "visit" ? byId.get(r.clientId) : undefined;
                    return (
                      <div className={`flex items-center gap-1 px-1.5 py-1.5 sm:gap-2 sm:px-3 ${r.kind === "break" ? "bg-base-200" : ""}`}>
                        {fixed ? (
                          <span role="img" aria-label={w.startedRow} className="flex size-9 shrink-0 items-center justify-center text-secondary max-sm:size-7">
                            <Lock aria-hidden className="size-4" />
                          </span>
                        ) : (
                          <span {...ctx.handleProps} className="sortable-handle flex size-9 shrink-0 items-center justify-center max-sm:size-7" aria-label={w.move(name)}>
                            <GripVertical aria-hidden className="size-4" />
                          </span>
                        )}
                        <span className={`w-36 shrink-0 text-sm font-semibold tabular-nums max-sm:w-[4.75rem] whitespace-nowrap ${t.clash || t.late ? "text-error" : ""}`}>
                          <span className="max-sm:hidden">{f.clockRange(t.start, t.end)}</span>
                          <span className="sm:hidden">{f.clock(t.start)}</span>
                        </span>
                        {r.kind === "break" ? (
                          <span className="flex size-8 shrink-0 items-center justify-center max-sm:hidden"><Coffee aria-hidden className="size-4 text-secondary" /></span>
                        ) : (
                          <Avatar size="sm" color="primary" aria-hidden className="shrink-0 max-sm:hidden">{initials(null, name)}</Avatar>
                        )}
                        <span className="flex min-w-0 flex-auto flex-col leading-tight">
                          <span className="truncate font-semibold">{name}</span>
                          {c?.uci && <span className="truncate text-sm text-secondary max-sm:hidden">UCI {c.uci}</span>}
                        </span>
                        <NativeSelect aria-label={w.length(name)} value={String(r.minutes)} onChange={(e) => change(r.key, Number(e.target.value))} disabled={Boolean(fixed)} className="w-28 shrink-0 max-sm:w-[6.5rem]">
                          {lengths(r).map((n) => (
                            <option key={n} value={n}>{w.minutes(n)}</option>
                          ))}
                        </NativeSelect>
                        {/* On a phone a person is taken out in Add individuals, so the name has room; a break keeps its X. */}
                        {fixed ? (
                          <span className="size-9 shrink-0 max-sm:hidden" />
                        ) : (
                          <Button type="button" variant="ghost" shape="square" aria-label={w.takeOut(name)} onClick={() => remove(r.key)} className={`shrink-0 ${r.kind === "visit" ? "max-sm:hidden" : ""}`}>
                            <X aria-hidden />
                          </Button>
                        )}
                      </div>
                    );
                  }}
                />
              ) : (
                <p className="text-sm text-secondary">{w.noneYet}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <Button type="button" size="sm" onClick={() => set({ rows: [...v.rows, { key: key(), kind: "break", minutes: v.each }] })} disabled={!visitsIn.length}>
                  <Plus aria-hidden />
                  {w.addBreak}
                </Button>
                {v.rows.length > 1 && <span className="text-sm text-secondary">{w.dragHint}</span>}
              </div>
            </div>
            <div className="flex min-w-0 flex-col gap-6 border-t border-base-200 pt-6 @3xl:col-start-1 @3xl:row-start-2">
              <FormSection id={`${id}-logs`} title={w.log}>
                <p className="-mt-3 text-sm text-secondary">{w.logEach}</p>
              </FormSection>
              {options.milesPaid && (
                <FormSection id={`${id}-miles`} title={w.milesTitle}>
                  <p className="-mt-3 text-sm text-secondary">{w.milesDay}</p>
                </FormSection>
              )}
            </div>
          </div>
        </div>
        <div ref={answers} className="flex flex-col gap-3 empty:hidden">
          {past && <PageNote role="alert" color="warning">{w.pastDay}</PageNote>}
          {(clash || late) && <PageNote role="alert" color="error">{clash ? w.dayClash : w.dayLate}</PageNote>}
          {asked.warning && (
            <PageNote role="alert" color="warning" className="items-start!">
              <AlertContent className="gap-2">
                <AlertTitle>{visit ? w.checkFirstEdit : w.checkFirst}</AlertTitle>
                <AlertDescription className="whitespace-pre-line">{asked.warning}</AlertDescription>
                <Checkbox checked={acknowledge} onChange={(e) => setAcknowledge(e.target.checked)} required color="primary">{visit ? w.readEdit : w.read}</Checkbox>
              </AlertContent>
            </PageNote>
          )}
          {asked.error && <PageNote role="alert" color="error" className="whitespace-pre-line">{asked.error}</PageNote>}
        </div>
      </FormModalBody>
      <FormModalFoot start={footStart}>
        <Button type="button" onClick={leave}>{w.cancel}</Button>
        <Button type="submit" color="primary" loading={sending} disabled={!visitsIn.length || clash || late || past}>{visit ? w.updateMany : w.bookMany}</Button>
      </FormModalFoot>
    </form>
  );
}
