"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type ReactNode } from "react";
import { Button, Field, FieldControl, FieldLabel, FieldStatus, Heading, Label, NativeSelect } from "@wizeworks/silicaui-react";
import { LOG_KEYS, SERVICE_LOG_PLACE_DETAIL_MAX, SERVICE_LOG_PLACES, SERVICE_LOG_TEXT_MAX, type FacilityName, type NoteAnswer, type NoteAnswers, type ServiceLogLocation, type ServiceLogPlace, type VisitDetail } from "@tendline/contracts";
import { logAnswers, logDetails, placeNeedsWords, unfinishedLogFields } from "@tendline/domain";
import { logFieldLabel } from "@tendline/i18n";
import { useToast } from "@tendline/ui/alerts";
import { ConsequenceDialog, type ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { LogTemplateSection } from "@tendline/ui/log-template";
import { PageNote } from "@tendline/ui/page-note";
import { SidePanelBody, SidePanelFoot, useSidePanel } from "@tendline/ui/side-panel";
import { saveDetails, saveLocation, submitImpact, submitVisit } from "@/app/visits/[id]/note/actions";
import { useWords } from "@/components/lang";
import { NoteControl } from "@/components/note/note-control";
import { FieldPair } from "@/components/record-parts";
import { clientName } from "@/lib/format";
import { failedWords, withDeadline } from "@/lib/settle";

const FIXED = SERVICE_LOG_PLACES.filter((p) => p !== "facility");
const isFixed = (value: string): value is Exclude<ServiceLogPlace, "facility"> => (FIXED as readonly string[]).includes(value);

/**
 * VISIT-26 to VISIT-29, D-127, D-169: the service log, written in the visit itself once it is over: what was done, on the
 * service's own fields, and where it was, with where in words when the place asks. Save keeps what is written, finished
 * or not. Submit log saves it, says what submitting changes, from the API, and sends it to review, or approves it on its
 * own (APPR-01). It never needs the clinical note. `before` and `after`: the rest of the visit, around the form.
 */
export function LogForm({ visit, location, facilities, before, after }: {
  visit: Pick<VisitDetail, "id" | "client" | "status" | "service" | "serviceLogDetails" | "serviceLogForm">;
  location: ServiceLogLocation | null;
  facilities: FacilityName[];
  before: ReactNode;
  after: ReactNode;
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const { lang, t, terms } = useWords();
  const w = t.submit;
  const form = visit.serviceLogForm;
  const at = location ? (location.facility?.id ?? location.place) : "";
  const [answers, setAnswers] = useState<NoteAnswers>(() => logAnswers(visit.serviceLogDetails));
  const [place, setPlace] = useState<string>(at);
  const [where, setWhere] = useState(location?.detail ?? "");
  /** What the API holds, to tell what is left to save. */
  const [kept, setKept] = useState({ answers, place, where });
  /** Submit log was pressed: what is still empty is marked. */
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<{ at: "place" | "where" | "send"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [impact, setImpact] = useState<ConsequenceLine[] | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [submitting, startSubmitting] = useTransition();

  const newDetails = answers !== kept.answers;
  const newPlace = place !== kept.place || where.trim() !== kept.where.trim();
  useSidePanel(newDetails || newPlace);

  const asks = isFixed(place) && placeNeedsWords({ place, detail: null }) ? place : null;
  const needed = new Set(unfinishedLogFields(form.fields, logDetails(answers)).map((x) => x.key));
  const again = visit.status === "sent_back";

  function change(key: string, value: NoteAnswer | undefined) {
    setAnswers((now) => {
      const next = { ...now };
      if (value === undefined) delete next[key];
      else next[key] = value;
      return next;
    });
  }

  /** True once the API holds everything on screen. */
  async function keep(): Promise<boolean> {
    if (newPlace && asks && !where.trim()) {
      setError({ at: "where", text: w.needsWhere });
      return false;
    }
    setError(null);
    const sends = [
      newDetails && (() => saveDetails(visit.id, logDetails(answers))),
      newPlace && place && (() => saveLocation(visit.id, isFixed(place) ? { place, ...(asks ? { detail: where.trim() } : {}) } : { place: "facility", facilityId: place })),
    ];
    for (const send of sends) {
      if (!send) continue;
      const result = await withDeadline<{ error: string | null }>(send()).catch((x: unknown) => ({ error: failedWords(x, t.outbox) }));
      if (result.error !== null) {
        setError({ at: "send", text: result.error });
        return false;
      }
    }
    setKept({ answers, place, where });
    return true;
  }

  const save = () =>
    startSaving(async () => {
      if (!(await keep())) return;
      toast.add({ title: t.serviceLogs.saved, type: "success" });
      router.refresh();
    });

  const ask = () =>
    startSaving(async () => {
      setTried(true);
      if (needed.size > 0) return document.getElementById(`field-${[...needed][0]}`)?.scrollIntoView({ block: "center" });
      if (!place) return setError({ at: "place", text: w.needsLocation });
      if (asks && !where.trim()) return setError({ at: "where", text: w.needsWhere });
      if (!(await keep())) return;
      setImpact(null);
      setConfirmError(null);
      setConfirming(true);
      try {
        const result = await submitImpact(visit.id);
        if (result.lines) setImpact(result.lines);
        else setConfirmError(result.error);
      } catch {
        setConfirmError(w.impactFailed);
      }
    });

  function submit() {
    setConfirmError(null);
    startSubmitting(async () => {
      // PLAT-08: a submit that never answers, or a release mid-submit, still comes back with a message.
      const result = await withDeadline(submitVisit(visit.id)).catch((e: unknown) => ({ visit: null, error: failedWords(e, t.outbox) }));
      if (result.visit === null) return setConfirmError(result.error);
      setConfirming(false);
      const approved = result.visit.status === "approved";
      toast.add({ title: approved ? w.approvedTitle : w.sentTitle, description: approved ? w.approvedText : w.sentText, type: "success" });
      // The visit and the list behind it now read as sent.
      router.refresh();
    });
  }

  return (
    <>
      <SidePanelBody>
        {before}
        <div className="flex flex-col gap-3">
        <Heading level={3} size={6}>{t.serviceLogs.title}</Heading>
        <div>
        <LogTemplateSection form kind={visit.service.kind} version={form.version} newest={form.newest} lang={lang}>
          {form.fields.map((x) => (
            <NoteControl
              key={x.key}
              field={{ ...x, label: logFieldLabel(x, lang) }}
              value={answers[x.key]}
              pills
              behaviors={[]}
              steps={[]}
              disabled={saving}
              missing={tried && needed.has(x.key)}
              missingText={x.key === LOG_KEYS.performed ? w.performedNeeded : undefined}
              max={x.key === LOG_KEYS.performed || x.key === LOG_KEYS.details ? SERVICE_LOG_TEXT_MAX : undefined}
              onChange={(v) => change(x.key, v)}
            />
          ))}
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
              {error?.at === "place" && <FieldStatus status="error" attached={false}>{error.text}</FieldStatus>}
            </div>
            {asks && (
              <Field invalid={error?.at === "where"}>
                <FieldLabel>{asks === "other" ? w.whereOther : w.whereCommunity}</FieldLabel>
                <FieldControl value={where} maxLength={SERVICE_LOG_PLACE_DETAIL_MAX} autoComplete="off" aria-invalid={error?.at === "where" || undefined} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWhere(e.target.value)} />
                {error?.at === "where" && <FieldStatus status="error" attached={false}>{error.text}</FieldStatus>}
              </Field>
            )}
          </FieldPair>
        </LogTemplateSection>
        </div>
        </div>
        {after}
        {error?.at === "send" && <PageNote role="alert" color="error">{error.text}</PageNote>}
      </SidePanelBody>
      <SidePanelFoot>
        <Button className="max-sm:order-last max-sm:min-h-11" onClick={save} disabled={saving || submitting}>{t.serviceLogs.save}</Button>
        <Button color="primary" className="max-sm:min-h-11" onClick={ask} loading={saving} disabled={submitting}>{again ? w.again : w.submit}</Button>
      </SidePanelFoot>
      <ConsequenceDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={w.confirmTitle(clientName(visit.client))}
        lines={impact}
        error={confirmError}
        loadingLabel={w.impactLoading}
        confirmLabel={again ? w.again : w.submit}
        pendingLabel={w.submitting}
        cancelLabel={w.keepEditing}
        pending={submitting}
        onConfirm={submit}
      />
    </>
  );
}
