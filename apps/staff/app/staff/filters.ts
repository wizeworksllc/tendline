import { STAFF_ROLES, type StaffSort } from "@tendline/contracts";
import type { StaffWords, terms } from "@tendline/i18n";
import type { IndexFilter } from "@tendline/ui/index-filters";
import type { SortColumn } from "@tendline/ui/list-sort";

type Choice = { value: string; label: string; count?: number };

/** D-159: what the staff can be sorted by, for the table's column names and a phone's Sort. month: "Dec". */
export function staffColumns(t: StaffWords, month: string): Record<StaffSort, SortColumn<StaffSort>> {
  const w = t.visits.staff;
  return {
    name: { key: "name", label: w.name, holds: "text" },
    role: { key: "role", label: w.role, holds: "text" },
    supervisor: { key: "supervisor", label: w.supervisor, holds: "text" },
    caseload: { key: "caseload", label: w.clients, holds: "number" },
    hours: { key: "hours", label: w.hours(month), holds: "number" },
    credentials: { key: "credentials", label: w.credentials, holds: "status" },
  };
}

/** STAFF-01, D-131: what narrows the staff. shows: empty on Inactive, where credentials are not tracked. */
export function staffFilters(t: StaffWords, names: ReturnType<typeof terms>, { statuses, shows }: { statuses: Choice[]; shows: Choice[] }): IndexFilter[] {
  const w = t.visits.staff;
  return [
    // Show's counts are the status's, so a new status starts it again.
    { key: "status", label: w.status, icon: "status", start: "active", resets: ["attention"], options: statuses },
    ...(shows.length ? [{ key: "attention", label: w.show, icon: "show" as const, options: shows }] : []),
    { key: "role", label: w.role, icon: "kind", options: [{ value: "", label: w.allRoles }, ...STAFF_ROLES.map((r) => ({ value: r, label: names.staffRole[r] }))] },
  ];
}
