import { LinkTabs } from "@/components/link-tabs";
import type { FieldWords } from "@tendline/i18n";

/** The two halves of Time and mileage: the hours worked, and what driving and expenses come to. */
export function TimeTabs({ current, t }: { current: "time" | "travel"; t: FieldWords }) {
  return (
    <LinkTabs
      label={t.travel.tabs}
      tabs={[
        { label: t.travel.week, href: "/time", current: current === "time" },
        { label: t.travel.travel, href: "/time/mileage", current: current === "travel" },
      ]}
    />
  );
}
