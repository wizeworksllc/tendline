"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Card,
  CardBody,
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
  FieldStatus,
  Heading,
  Input,
  MetadataItem,
  MetadataList,
  Textarea,
} from "@wizeworks/silicaui-react";
import type { VisitDetail, VisitTrip } from "@tendline/contracts";
import { AlertTriangle, Car } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { clientName } from "@/lib/format";
import { failedWords, withDeadline } from "@/lib/settle";
import { saveMiles } from "../actions";

/**
 * EXP-01, EXP-02: the trip that arrived at this visit and the miles claimed
 * for it. Different miles need a reason; a change past the agency's percent
 * sends the visit to the supervisor.
 */
export function TripCard({ visit, flagPercent }: { visit: VisitDetail; flagPercent: number }) {
  const [trip, setTrip] = useState<VisitTrip>(visit.trip!);
  const [editing, setEditing] = useState(false);
  const [claimed, setClaimed] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [flagged, setFlagged] = useState(visit.flags.some((f) => f.code === "MILEAGE_EDITED"));
  const router = useRouter();
  const { t, f } = useWords();
  const w = t.checkout.trip;
  const change = useRef<HTMLButtonElement>(null);

  const worked = trip.calculatedMiles;
  const route =
    trip.from === "home"
      ? w.fromHome(clientName(visit.client))
      : trip.from === "visit" && trip.fromClient
        ? w.fromVisit(clientName(trip.fromClient), clientName(visit.client))
        : trip.from === "session" && trip.fromFacility
          ? w.fromVisit(trip.fromFacility, clientName(visit.client))
          : w.to(clientName(visit.client));
  const typed = Number(claimed);
  const backToWorked = claimed !== "" && Number.isFinite(typed) && Math.round(typed * 10) / 10 === (worked ?? 0);

  // Miles typed for a trip whose road distance is unknown are the whole drive; the commute came off after.
  const typedTotal = trip.roadMiles === null ? Math.round((trip.claimedMiles + trip.commuteMiles) * 10) / 10 : trip.claimedMiles;

  function open() {
    setClaimed(String(typedTotal));
    setReason(trip.editReason ?? "");
    setError(null);
    setEditing(true);
  }

  async function save() {
    if (claimed === "" || !Number.isFinite(typed) || typed < 0 || typed > 500) {
      setError(w.milesRange);
      return;
    }
    if (!backToWorked && !reason.trim()) {
      setError(worked === null ? w.sayHow : w.sayWhy);
      return;
    }
    setSaving(true);
    const result = await withDeadline(saveMiles(visit.id, { claimedMiles: typed, ...(backToWorked ? {} : { reason: reason.trim() }) })).catch(
      (e: unknown) => ({ visit: null, error: failedWords(e, t.outbox) }),
    );
    setSaving(false);
    if (result.error !== null) {
      setError(result.error);
      return;
    }
    setTrip(result.visit.trip!);
    setFlagged(result.visit.flags.some((f) => f.code === "MILEAGE_EDITED"));
    close();
    router.refresh();
  }

  /** Back to the card as it was; the keyboard goes back to Change. */
  function close() {
    setEditing(false);
    setError(null);
    requestAnimationFrame(() => change.current?.focus());
  }

  return (
    <Card>
      <CardBody className="gap-2">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={6}>
            {w.title}
          </Heading>
          {!editing && (
            <Button ref={change} size="sm" onClick={open} className="-my-2 min-h-11">
              {w.change}
            </Button>
          )}
        </div>

        {trip.from === "none" ? (
          <p className="text-sm text-secondary">{w.firstVisit}</p>
        ) : (
          // The route name wraps; the miles never break.
          <MetadataList className="grid-cols-[minmax(0,1fr)_auto]">
            <MetadataItem label={<span className="flex items-start gap-2"><Car aria-hidden className="mt-1 size-4 shrink-0" />{route}</span>} className="whitespace-nowrap tabular-nums">
              {trip.roadMiles !== null ? f.miles(trip.roadMiles) : trip.claimedMiles > 0 ? f.miles(typedTotal) : w.notKnown}
            </MetadataItem>
            {trip.commuteMiles > 0 && (
              <MetadataItem label={w.lessCommute} className="whitespace-nowrap tabular-nums">
                − {f.miles(trip.commuteMiles)}
              </MetadataItem>
            )}
            <MetadataItem label={w.claimed} className="font-semibold whitespace-nowrap tabular-nums">
              {f.miles(trip.claimedMiles)}
            </MetadataItem>
            {trip.amountCents !== null && (
              <MetadataItem label={w.pay} className="whitespace-nowrap tabular-nums">
                {f.money(trip.amountCents)}
              </MetadataItem>
            )}
          </MetadataList>
        )}

        {!editing && trip.editReason && (
          <p className="flex items-start gap-2 text-sm">
            {flagged && <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />}
            <span>
              {w.yourReason(trip.editReason)}
              {flagged && <span className="block text-secondary">{w.supervisorChecks}</span>}
            </span>
          </p>
        )}

        {/* Once miles are typed in, "type your miles with Change" is done. */}
        {!editing && !(trip.roadMiles === null && trip.from !== "none" && typedTotal > 0) && (
          <p className="text-sm text-secondary">
            {trip.roadMiles === null && trip.from !== "none"
              ? w.noRoad
              : trip.estimated
                ? w.estimated
                : w.workedOutText(f.number(flagPercent, 2))}
          </p>
        )}

        {editing && (
          <div className="flex flex-col gap-4 pt-1" onKeyDown={(e) => e.key === "Escape" && !saving && (e.stopPropagation(), close())}>
            <Field>
              <FieldLabel className="font-semibold">{w.milesLabel}</FieldLabel>
              <FieldControl
                render={<Input inputMode="decimal" />}
                autoFocus
                value={claimed}
                autoComplete="off"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setClaimed(e.target.value.replace(/[^\d.]/g, ""))}
              />
              <FieldDescription>{worked === null ? w.noWorkedOut : w.workedOut(f.miles(worked))}</FieldDescription>
            </Field>
            {!backToWorked && (
              <Field>
                <FieldLabel className="font-semibold">{worked === null ? w.howCounted : w.whyDifferent}</FieldLabel>
                <FieldControl
                  render={<Textarea rows={2} />}
                  value={reason}
                  maxLength={500}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setReason(e.target.value)}
                />
                <FieldDescription>{worked === null ? w.howExample : w.whyExample}</FieldDescription>
              </Field>
            )}
            {error && (
              <FieldStatus status="error" attached={false}>
                {error}
              </FieldStatus>
            )}
            <div className="flex flex-wrap gap-2">
              <Button color="primary" onClick={save} loading={saving}>
                {saving ? w.saving : w.save}
              </Button>
              <Button onClick={close} disabled={saving}>
                {t.checkout.cancel}
              </Button>
            </div>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
