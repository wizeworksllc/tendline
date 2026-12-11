"use client";
import { useRouter } from "next/navigation";
import { TimeZoneSync } from "@tendline/ui/time-zone-sync";

/** D-26: keeps the tz cookie on this device's clock, and redraws the page when the clock changes. */
export function TimeZone() {
  const router = useRouter();
  return <TimeZoneSync refresh={router.refresh} />;
}
