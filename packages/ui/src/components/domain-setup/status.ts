// TEN-02: what an address's status says, in words (components.md: colour plus
// a word or icon). Kept apart from the component so the words can be tested
// without a browser.
import type { DomainSetupRow, DomainState } from "@tendline/contracts";
import type { DomainSetupWords } from "@tendline/i18n";

export type DomainTone = "success" | "info" | "warning";

const TONE: Record<DomainState, DomainTone> = { connected: "success", waiting: "info", wrong: "warning" };

export interface DomainStatus {
  /** The table's badge: one or two words. */
  badge: string;
  tone: DomainTone;
  /** The open address's sentence: "Waiting for the change. This can take up to an hour." */
  line: string;
  /** Each thing a check found, with the fix: "We found a different value: … Change it to …". */
  fixes: string[];
}

/** The value to set for a problem: the routing record for the CNAME or A, the TXT record for the token. */
function wanted(row: DomainSetupRow, code: string): string {
  const purpose = code.startsWith("token") ? "own" : "route";
  return row.records.find((r) => r.purpose === purpose)?.value ?? "";
}

export function domainStatus(row: Pick<DomainSetupRow, "state" | "problems" | "records">, w: DomainSetupWords): DomainStatus {
  return {
    badge: w.badge[row.state],
    tone: TONE[row.state],
    line: w.stateLine[row.state],
    fixes: row.state === "connected" ? [] : row.problems.map((p) => w.problem[p.code](p.found ?? "", wanted(row as DomainSetupRow, p.code))),
  };
}
