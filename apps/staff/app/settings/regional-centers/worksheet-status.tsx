import { StateLabel } from "@/components/state-label";

/** BILL-01: is the worksheet layout checked against a real invoice from this center? */
export function WorksheetStatus({ checked }: { checked: boolean }) {
  return <StateLabel tone={checked ? "ok" : "warning"} text={checked ? "Confirmed" : "Needs a sample invoice"} />;
}
