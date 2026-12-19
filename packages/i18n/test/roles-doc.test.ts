import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROLE_ACCESS, ROLE_CAPABILITIES, STAFF_ROLES, type RoleAccess, type RoleCapability, type StaffRole } from "@tendline/contracts";

// The permissions matrix in the roles doc is the source people read; ROLE_ACCESS is
// what the screens show. This keeps the two the same (CLAUDE.md: docs are the truth).
const DOC = readFileSync(new URL("../../../docs/01-product/roles-and-permissions.md", import.meta.url), "utf8");

const ROWS: Record<string, RoleCapability> = {
  Referrals: "referrals",
  "Client demographics": "client_details",
  Authorizations: "authorizations",
  "Schedule visits": "schedule",
  "Check in/out": "check_in",
  "Session notes": "session_notes",
  "Behavior data": "behavior_data",
  "Approve visits/expenses": "approve_visits",
  "Client plans and documents": "plans",
  "E-signatures": "signatures",
  "Crisis call log": "crisis_log",
  "Billing worksheets": "billing_worksheets",
  "Payroll export": "payroll_export",
  Dashboards: "dashboards",
  "Staff records and compliance": "staff_records",
  "User and role management": "user_management",
  "Audit log": "audit_log",
  "Settings (rates, service codes, Regional Centers)": "settings",
  "Training courses": "training",
  "Export all agency data": "data_export",
  "Record retention": "record_retention",
  "Web addresses (domains)": "web_addresses",
  "Report deadlines": "report_deadlines",
  Goals: "goals",
  "Time outside visits and time off": "staff_time",
  Supervision: "supervision",
  "Team messages": "staff_messages",
  "News and library": "content",
  "Staff documents": "staff_documents",
  "Onboarding and offboarding": "onboarding",
  "Staff directory": "staff_directory",
  Tasks: "tasks",
  "Import existing data": "data_import",
  "Company calendar": "company_calendar",
  Incidents: "incidents",
  Diagnoses: "diagnoses",
  "Center and partner assignments": "place_assignments",
};
const COLUMNS: Record<string, StaffRole> = { Owner: "owner", Ops: "operations", Billing: "billing", BCBA: "bcba", Consultant: "consultant", "Crisis (on call)": "crisis" };
const LETTER = { read: "R", write: "W", approve: "A" } as const;
const SUFFIX = { own: "own", crisis: "crisis", own_team: "own team", self: "self", billing_fields: "(billing fields)", own_units_left: "own (units left)", non_owner_roles: "(non-owner roles)" } as const;
const DASHBOARD = { owner_dashboard: "Owner", operations_dashboard: "Ops", supervisor_dashboard: "Supervisor" } as const;

/** One cell as the doc writes it: "R W own", "—", "Supervisor". */
function docCell(access: RoleAccess | undefined): string {
  if (!access) return "—";
  if (access.scope && access.scope in DASHBOARD) return DASHBOARD[access.scope as keyof typeof DASHBOARD];
  const letters = access.can.map((c) => LETTER[c]).join(" ");
  return access.scope ? `${letters} ${SUFFIX[access.scope as keyof typeof SUFFIX]}` : letters;
}

function docMatrix() {
  const table = DOC.slice(DOC.indexOf("## Permissions matrix"), DOC.indexOf("## Rules"));
  const lines = table.split("\n").filter((l) => l.startsWith("|"));
  const cells = (l: string) => l.split("|").slice(1, -1).map((c) => c.trim());
  const head = cells(lines[0]!);
  return lines.slice(2).map((l) => {
    const row = cells(l);
    return { label: row[0]!, byColumn: Object.fromEntries(head.map((h, i) => [h, row[i]!])) };
  });
}

describe("roles and permissions (PLAT-01)", () => {
  it("PLAT-01 the roles table on screen matches the permissions matrix in the roles doc", () => {
    const rows = docMatrix();
    expect(rows.map((r) => ROWS[r.label])).toEqual([...ROLE_CAPABILITIES]);
    for (const row of rows) {
      const capability = ROWS[row.label]!;
      for (const [column, role] of Object.entries(COLUMNS)) {
        expect(`${row.label} / ${column}: ${docCell(ROLE_ACCESS[capability][role])}`).toBe(`${row.label} / ${column}: ${row.byColumn[column]}`);
      }
    }
    expect(Object.values(COLUMNS).sort()).toEqual([...STAFF_ROLES].sort());
  });
});
