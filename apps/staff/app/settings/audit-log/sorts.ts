import type { AuditSort } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

/** D-159: what the entries can be sorted by, for the table and a phone's Sort. */
export function auditColumns(t: StaffWords): Record<AuditSort, SortColumn<AuditSort>> {
  return {
    when: { key: "when", label: t.settings.when, holds: "date" },
    who: { key: "who", label: t.settings.who, holds: "text" },
    action: { key: "action", label: t.settings.audit.action, holds: "text" },
  };
}
