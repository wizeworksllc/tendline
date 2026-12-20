import type { FieldWords } from "@tendline/i18n";
import { LinkTabs } from "@/components/link-tabs";

/** The two halves of Time and mileage: the hours worked, and what driving and expenses come to. Hours counts entries sent back, when there are any. */
export function TimeTabs({ current, t, sentBack = 0 }: { current: "time" | "travel"; t: FieldWords; sentBack?: number }) {
  return (
    <LinkTabs
      label={t.travel.tabs}
      tabs={[
        { label: t.travel.week, href: "/time", current: current === "time", ...(sentBack ? { count: sentBack } : {}) },
        { label: t.travel.travel, href: "/time/mileage", current: current === "travel" },
      ]}
    />
  );
}
