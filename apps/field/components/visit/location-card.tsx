"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";
import { Field, FieldControl, FieldLabel, FieldStatus, Label, NativeSelect } from "@wizeworks/silicaui-react";
import { SERVICE_LOG_PLACE_DETAIL_MAX, SERVICE_LOG_PLACES, type FacilityName, type ServiceLogLocation, type ServiceLogLocationInput, type ServiceLogPlace } from "@tendline/contracts";
import { saveLocation } from "@/app/visits/[id]/note/actions";
import { placeNeedsWords } from "@tendline/domain";
import { useWords } from "@/components/lang";
import { onLogFlush, type FlushState } from "@/lib/log-flush";
import { failedWords, withDeadline } from "@/lib/settle";

const FIXED = SERVICE_LOG_PLACES.filter((p) => p !== "facility");
const isFixed = (value: string): value is Exclude<ServiceLogPlace, "facility"> => (FIXED as readonly string[]).includes(value);
/** The list's value: a facility by its ID, any other place by its code. */
const valueOf = (l: ServiceLogLocation | null) => (l ? (l.facility?.id ?? l.place) : "");

/**
 * VISIT-26 (D-129): where the service took place, on the service log: one of
 * the agency's facilities or another place. It saves when it is chosen, and
 * the visit cannot be submitted without it. VISIT-29: Community Outing and
 * Other also ask where, saved when the person leaves the box.
 */
export function LocationCard({ visitId, location, facilities }: { visitId: string; location: ServiceLogLocation | null; facilities: FacilityName[] }) {
  const router = useRouter();
  const { t, terms } = useWords();
  const w = t.submit;
  const id = useId();
  const [value, setValue] = useState(valueOf(location));
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [where, setWhere] = useState(location?.detail ?? "");
  const [tried, setTried] = useState(false);
  const kept = useRef(location?.detail ?? "");
  const asks = isFixed(value) && placeNeedsWords({ place: value, detail: null }) ? value : null;

  const saveWhere = useCallback(async (): Promise<FlushState> => {
    if (!value) {
      setTried(true);
      document.getElementById(id)?.focus();
      return "missing";
    }
    if (!asks) return "saved";
    const detail = where.trim();
    if (detail !== kept.current) {
      const result = await withDeadline(saveLocation(visitId, { place: asks, detail: detail || null })).catch((e: unknown) => ({ visit: null, error: failedWords(e, t.outbox) }));
      if (result.visit === null) {
        setError(result.error);
        return "failed";
      }
      kept.current = detail;
      setError(null);
      router.refresh();
    }
    if (detail) return "saved";
    setTried(true);
    document.getElementById(`${id}-where`)?.focus();
    return "missing";
  }, [value, asks, where, visitId, id, router, t.outbox]);
  useEffect(() => onLogFlush(visitId, saveWhere), [visitId, saveWhere]);

  function choose(next: string) {
    const before = value;
    const input: ServiceLogLocationInput = isFixed(next) ? { place: next } : { place: "facility", facilityId: next };
    setValue(next);
    setWhere("");
    kept.current = "";
    setTried(false);
    setError(null);
    startSaving(async () => {
      const result = await withDeadline(saveLocation(visitId, input)).catch((e: unknown) => ({ visit: null, error: failedWords(e, t.outbox) }));
      if (result.visit === null) {
        setValue(before);
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>{w.location}</Label>
        <NativeSelect id={id} value={value} disabled={saving} onChange={(e) => choose(e.target.value)} aria-invalid={(tried && !value) || undefined} aria-describedby={error ? `${id}-error` : undefined}>
          <option value="" disabled>{w.chooseLocation}</option>
          {facilities.length > 0 && (
            <optgroup label={w.facilities}>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </optgroup>
          )}
          <optgroup label={w.otherPlaces}>
            {FIXED.map((p) => (
              <option key={p} value={p}>{terms.serviceLogPlace[p]}</option>
            ))}
          </optgroup>
        </NativeSelect>
        {tried && !value && <FieldStatus status="error" attached={false}>{w.needsLocation}</FieldStatus>}
      </div>
        {asks && (
          <Field>
            <FieldLabel>{asks === "other" ? w.whereOther : w.whereCommunity}</FieldLabel>
            <FieldControl
              id={`${id}-where`}
              value={where}
              maxLength={SERVICE_LOG_PLACE_DETAIL_MAX}
              autoComplete="off"
              aria-invalid={(tried && !where.trim()) || undefined}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWhere(e.target.value)}
              onBlur={() => where.trim() && void saveWhere()}
            />
            {tried && !where.trim() && <FieldStatus status="error" attached={false}>{w.needsWhere}</FieldStatus>}
          </Field>
        )}
        {error && <FieldStatus id={`${id}-error`} status="error" attached={false} role="alert">{error}</FieldStatus>}
    </div>
  );
}
