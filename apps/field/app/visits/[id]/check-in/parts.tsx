"use client";

// What every check-in screen shares (VISIT-22): the scan, a facility, by hand,
// and a facility session. So they read the same.
import type { ComponentProps } from "react";
import { Alert, AlertContent, AlertDescription, Button } from "@wizeworks/silicaui-react";
import type { MyVisit } from "@tendline/contracts";
import { CircleAlert, CircleCheck, RefreshCw } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { CheckCard } from "@/components/visit/check-rows";
import { FOOTER_MAIN } from "@/components/visit/footer";
import { addressLine, placeRow, timeRow, unitsRow } from "@/lib/check-rows";
import { usePermission } from "@/lib/permission";
import { useMinutes } from "@/lib/use-minutes";
import type { Place } from "@/lib/use-place";
import type { CheckIn } from "./use-check-in";

/** The one retry, for the camera and the location alike. */
export function TryAgain({ onClick }: { onClick: () => void }) {
  const { t } = useWords();
  return (
    <Button onClick={onClick} className="min-h-11">
      <RefreshCw aria-hidden />
      {t.checkin.tryAgain}
    </Button>
  );
}

/** The place, the time and the units left, worked out on the phone. The server decides at check-in. */
export function BeforeCheckIn({ mine, place, className }: { mine: MyVisit; place: Place; className?: string }) {
  const words = useWords();
  const permission = usePermission("geolocation");
  const minutesFromStart = useMinutes(mine.minutesFromStart);
  const w = words.t.checkin.before;
  const v = mine.visit;
  const rows = [
    ...(mine.placeCheck
      ? [placeRow({ located: place.located, permission, check: mine.placeCheck, accuracyLimit: mine.limits.gpsAccuracyMeters, address: addressLine(mine.address), moved: mine.newAddress }, words)]
      : []),
    timeRow({ minutesFromStart, booked: v.scheduledStart, windowMinutes: mine.limits.scheduleWindowMinutes, late: v.late }, words),
    unitsRow({ left: mine.unitsLeft, bookedMinutes: v.scheduledMinutes, unit: v.service.unit }, words),
  ];
  return <CheckCard title={w.title} rows={rows} words={{ pass: w.ready, review: w.review }} retry={<TryAgain onClick={place.again} />} className={className} />;
}

/** Why it did not go through, read out at once. */
export function Problem({ text, className = "" }: { text: string | null; className?: string }) {
  if (!text) return null;
  return (
    <Alert color="error" variant="soft" role="alert" className={className}>
      <CircleAlert aria-hidden />
      <AlertContent>
        <AlertDescription>{text}</AlertDescription>
      </AlertContent>
    </Alert>
  );
}

/** "Check in", and what it is doing while it does it. */
export function CheckInButton({ step, done, className = "", ...press }: Pick<CheckIn, "step" | "done"> & Pick<ComponentProps<typeof Button>, "className" | "onClick" | "type" | "form">) {
  const { t } = useWords();
  const busy = step !== "idle" || done !== null;
  return (
    <Button color="primary" size="lg" className={`${FOOTER_MAIN} ${className}`} disabled={busy} {...press}>
      {!busy && <CircleCheck aria-hidden />}
      {step === "locating" ? t.checkin.findingLocation : busy ? t.checkin.checkingIn : t.checkin.site.checkIn}
    </Button>
  );
}
