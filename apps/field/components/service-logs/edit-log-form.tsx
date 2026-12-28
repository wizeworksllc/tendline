"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useId, useState, useTransition, type FormEvent } from "react";
import { Button, Field, FieldControl, FieldLabel, FieldStatus, Label, NativeSelect } from "@wizeworks/silicaui-react";
import { LOG_KEYS, SERVICE_LOG_PLACE_DETAIL_MAX, SERVICE_LOG_PLACES, SERVICE_LOG_TEXT_MAX, type FacilityName, type NoteAnswer, type NoteAnswers, type ClientService, type ServiceLogDetails, type VisitLogForm, type ServiceLogLocation, type ServiceLogPlace, type VisitDetail } from "@tendline/contracts";
import { logAnswers, logDetails, placeNeedsWords, unfinishedLogFields } from "@tendline/domain";
import { logFieldLabel, visitCostWords } from "@tendline/i18n";
import { FormModalBody, FormModalFoot, useFormModal } from "@tendline/ui/form-modal";
import { LogTemplateSection } from "@tendline/ui/log-template";
import { refreshAfterClose } from "@tendline/ui/page-behind";
import { CostsDraft, useCostDraft } from "@tendline/ui/visit-costs";
import { saveDetails, saveLocation } from "@/app/visits/[id]/note/actions";
import { useWords } from "@/components/lang";
import { NoteControl } from "@/components/note/note-control";
import { FieldPair, FormSection } from "@/components/record-parts";
import { failedWords, withDeadline } from "@/lib/settle";
import { cameFrom } from "./log-costs";

const FIXED = SERVICE_LOG_PLACES.filter((p) => p !== "facility");
const isFixed = (value: string): value is Exclude<ServiceLogPlace, "facility"> => (FIXED as readonly string[]).includes(value);

/**
 * VISIT-26 to VISIT-29, EXP-02 (D-152): a service log's form. What was done, on the service's own fields; where it was,
 * a facility or another place, with where in words when the place asks; and the miles and expenses (D-164). Save keeps what is written, finished or not: only Submit visit needs all of it.
 */
export function EditLogForm({ visitId, details, form, kind, location, facilities, costs }: {
  visitId: string;
  details: ServiceLogDetails;
  form: VisitLogForm;
  /** The kind of the visit's service, which picks the template. */
  kind: ClientService | null;
  location: ServiceLogLocation | null;
  facilities: FacilityName[];
  costs: Pick<VisitDetail, "trip" | "expenses">;
}) {
  const id = useId();
  const { lang, t, terms } = useWords();
  const w = t.submit;
  const [answers, setAnswers] = useState<NoteAnswers>(() => logAnswers(details));
  const [first] = useState(answers);
  const wasPlace = location ? (location.facility?.id ?? location.place) : "";
  const wasWhere = location?.detail ?? "";
  const [place, setPlace] = useState(wasPlace);
  const [where, setWhere] = useState(wasWhere);
  const draft = useCostDraft(costs, lang);
  const [error, setError] = useState<{ at: "where" | "send"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();

  const newDetails = answers !== first;
  const newPlace = place !== wasPlace || where.trim() !== wasWhere;
  const { leave, close } = useFormModal(() => newDetails || newPlace || draft.typed());

  const asks = isFixed(place) && placeNeedsWords({ place, detail: null }) ? place : null;
  const needed = new Set(unfinishedLogFields(form.fields, logDetails(answers)).map((x) => x.key));

  function change(key: string, value: NoteAnswer | undefined) {
    setAnswers((now) => {
      const next = { ...now };
      if (value === undefined) delete next[key];
      else next[key] = value;
      return next;
    });
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (newPlace && asks && !where.trim()) return setError({ at: "where", text: w.needsWhere });
    if (!draft.settle()) return;
    setError(null);
    startSaving(async () => {
      const sends = [
        newDetails && (() => saveDetails(visitId, logDetails(answers))),
        newPlace && place && (() => saveLocation(visitId, isFixed(place) ? { place, ...(asks ? { detail: where.trim() } : {}) } : { place: "facility", facilityId: place })),
      ];
      for (const send of sends) {
        if (!send) continue;
        const result = await withDeadline<{ error: string | null }>(send()).catch((x: unknown) => ({ error: failedWords(x, t.outbox) }));
        if (result.error !== null) return setError({ at: "send", text: result.error });
      }
      const unsent = await draft.save(visitId);
      if (unsent) return setError({ at: "send", text: visitCostWords(lang).someNotSaved(unsent) });
      // The log and the list behind it show what was saved.
      refreshAfterClose();
      close();
    });
  }

  return (
    <form onSubmit={save} noValidate className="flex min-h-0 flex-auto flex-col">
      <FormModalBody>
        <LogTemplateSection form kind={kind} version={form.version} newest={form.newest} lang={lang}>
          {form.fields.map((x) => (
            <NoteControl
              key={x.key}
              field={{ ...x, label: logFieldLabel(x, lang) }}
              value={answers[x.key]}
              pills
              behaviors={[]}
              steps={[]}
              disabled={saving}
              missing={false}
              max={x.key === LOG_KEYS.performed || x.key === LOG_KEYS.details ? SERVICE_LOG_TEXT_MAX : undefined}
              onChange={(v) => change(x.key, v)}
            />
          ))}
          {needed.size > 0 && <p className="text-sm text-secondary">{t.serviceLogs.writeFirst}</p>}
        </LogTemplateSection>
        <FormSection id={`${id}-place`} title={t.serviceLogs.place}>
          <FieldPair>
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor={`${id}-at`}>{w.location}</Label>
              <NativeSelect
                id={`${id}-at`}
                value={place}
                disabled={saving}
                onChange={(e) => {
                  setPlace(e.target.value);
                  setWhere("");
                  setError(null);
                }}
              >
                <option value="" disabled>{w.chooseLocation}</option>
                {facilities.length > 0 && (
                  <optgroup label={w.facilities}>
                    {facilities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </optgroup>
                )}
                <optgroup label={w.otherPlaces}>
                  {FIXED.map((p) => <option key={p} value={p}>{terms.serviceLogPlace[p]}</option>)}
                </optgroup>
              </NativeSelect>
            </div>
            {asks && (
              <Field invalid={error?.at === "where"}>
                <FieldLabel>{asks === "other" ? w.whereOther : w.whereCommunity}</FieldLabel>
                <FieldControl value={where} maxLength={SERVICE_LOG_PLACE_DETAIL_MAX} autoComplete="off" aria-invalid={error?.at === "where" || undefined} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWhere(e.target.value)} />
                {error?.at === "where" && <FieldStatus status="error" attached={false}>{error.text}</FieldStatus>}
              </Field>
            )}
          </FieldPair>
        </FormSection>
        <FormSection id={`${id}-costs`} title={visitCostWords(lang).title}>
          <CostsDraft draft={draft} lang={lang} trip={costs.trip} from={cameFrom(costs.trip)} />
        </FormSection>
        {error?.at === "send" && <PageNote role="alert" color="error">{error.text}</PageNote>}
      </FormModalBody>
      <FormModalFoot>
        <Button type="button" onClick={leave}>{t.cancel}</Button>
        <Button type="submit" color="primary" loading={saving}>{t.serviceLogs.save}</Button>
      </FormModalFoot>
    </form>
  );
}
