"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertContent, AlertDescription, Button, Field, FieldControl, FieldDescription, FieldLabel, FieldStatus, Input, Textarea } from "@wizeworks/silicaui-react";
import type { VisitTrip } from "@tendline/contracts";
import { mileageCents, mileageEdited } from "@tendline/domain";
import { UserRoundCheck } from "@tendline/ui/icons";
import { saveMiles } from "@/app/visits/[id]/actions";
import { FormSheet } from "@/components/form-sheet";
import { useWords } from "@/components/lang";
import { failedWords, withDeadline } from "@/lib/settle";

const tenths = (n: number) => Math.round(n * 10) / 10;

/**
 * EXP-02: different miles for the trip, with a reason. It says what they pay
 * and when the supervisor checks the change, before they are saved. Mounted
 * again each time it opens, so it starts from the miles as they are.
 */
export function MilesSheet({ visitId, trip, flagPercent, open, onClose }: { visitId: string; trip: VisitTrip; flagPercent: number; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { t, f } = useWords();
  const w = t.checkout.trip;
  const worked = trip.calculatedMiles;
  // Miles typed for a trip whose road distance is unknown are the whole drive; the commute came off after.
  const unknown = trip.roadMiles === null;
  const before = String(unknown ? tenths(trip.claimedMiles + trip.commuteMiles) : trip.claimedMiles);
  const [claimed, setClaimed] = useState(before);
  const [reason, setReason] = useState(trip.editReason ?? "");
  const [error, setError] = useState<{ at: "miles" | "reason" | "send"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const typed = Number(claimed);
  const valid = claimed !== "" && Number.isFinite(typed) && typed >= 0 && typed <= 500;
  const asWorked = valid && tenths(typed) === (worked ?? 0);
  const pays = valid && trip.rateMills !== null ? mileageCents(Math.max(0, unknown ? typed - trip.commuteMiles : typed), trip.rateMills) : null;
  const big = valid && !asWorked && mileageEdited(worked, typed, { mileageFlagPercent: flagPercent });

  async function save() {
    if (!valid) return setError({ at: "miles", text: w.milesRange });
    if (!asWorked && !reason.trim()) return setError({ at: "reason", text: worked === null ? w.sayHow : w.sayWhy });
    setError(null);
    setSaving(true);
    const result = await withDeadline(saveMiles(visitId, { claimedMiles: typed, ...(asWorked ? {} : { reason: reason.trim() }) })).catch(
      (e: unknown) => ({ visit: null, error: failedWords(e, t.outbox) }),
    );
    setSaving(false);
    if (result.error !== null) return setError({ at: "send", text: result.error });
    onClose();
    router.refresh();
  }

  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={w.title}
      typed={claimed !== before || reason !== (trip.editReason ?? "")}
      busy={saving}
      save={
        <Button color="primary" size="lg" onClick={() => void save()} loading={saving} className="max-md:w-full">
          {saving ? w.saving : w.save}
        </Button>
      }
    >
      <Field>
        <FieldLabel className="font-semibold">{w.milesLabel}</FieldLabel>
        <FieldControl
          render={<Input inputMode="decimal" />}
          value={claimed}
          autoComplete="off"
          aria-invalid={error?.at === "miles" || undefined}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            setClaimed(e.target.value.replace(/[^\d.]/g, ""));
            setError(null);
          }}
        />
        <FieldDescription>
          {worked === null || unknown ? w.noWorkedOut : trip.commuteMiles > 0 ? w.byRoadLess(f.miles(worked), f.miles(trip.commuteMiles)) : w.byRoad(f.miles(worked))}
        </FieldDescription>
        {error?.at === "miles" && <FieldStatus status="error" attached={false}>{error.text}</FieldStatus>}
      </Field>
      {!asWorked && (
        <Field>
          <FieldLabel className="font-semibold">{worked === null ? w.howCounted : w.whyDifferent}</FieldLabel>
          <FieldControl
            render={<Textarea rows={2} />}
            value={reason}
            maxLength={500}
            aria-invalid={error?.at === "reason" || undefined}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              setReason(e.target.value);
              setError(null);
            }}
          />
          <FieldDescription>{worked === null ? w.howExample : w.whyExample}</FieldDescription>
          {error?.at === "reason" && <FieldStatus status="error" attached={false}>{error.text}</FieldStatus>}
        </Field>
      )}
      {pays !== null && (
        <p className="flex items-baseline justify-between gap-3 border-t border-base-300 pt-4" aria-live="polite">
          <span className="font-semibold">{w.pays}</span>
          <span className="text-lg font-semibold tabular-nums">{f.money(pays)}</span>
        </p>
      )}
      {big && (
        <PageNote color="warning" icon={<UserRoundCheck aria-hidden />}>
          <AlertContent>
            <AlertDescription>{w.bigChange}</AlertDescription>
          </AlertContent>
        </PageNote>
      )}
      {error?.at === "send" && <FieldStatus status="error" attached={false} role="alert">{error.text}</FieldStatus>}
    </FormSheet>
  );
}
