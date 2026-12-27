import type { FieldWords } from "@tendline/i18n";
import { ViewMenu } from "@/components/list-parts";

/** The two views of Time and mileage, on the search bar (D-159): the hours worked, and what driving and expenses come to. Hours counts entries sent back, when there are any. */
export function TimeViews({ now, t, sentBack = 0 }: { now: "time" | "travel"; t: FieldWords; sentBack?: number }) {
  const w = t.travel;
  return (
    <ViewMenu
      label={t.index.view}
      value={now === "time" ? w.week : w.mileage}
      options={[
        { label: w.week, href: "/time", on: now === "time", ...(sentBack ? { count: sentBack } : {}) },
        { label: w.travel, href: "/time/mileage", on: now === "travel" },
      ]}
    />
  );
}
