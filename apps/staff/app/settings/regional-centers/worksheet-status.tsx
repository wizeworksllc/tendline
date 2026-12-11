"use client";

import { useWords } from "@/components/lang";
import { StateLabel } from "@/components/state-label";

/** BILL-01: is the worksheet layout checked against a real invoice from this center? */
export function WorksheetStatus({ checked }: { checked: boolean }) {
  const { t } = useWords();
  return <StateLabel tone={checked ? "ok" : "warning"} text={checked ? t.settings.centers.confirmed : t.shared.billing.needsSample} />;
}
