// PLAT-01: what the signed-in person may change, worked out once per request
// from ROLE_ACCESS. Pages hide a control the API would refuse; the API still
// checks every request (apps/api/src/access.ts), so this is about not offering
// a button that can only fail.
import { cache } from "react";
import { ROLE_ACCESS, clientScopeOf, roleCan } from "@tendline/contracts";
import { currentUser } from "./session";

export interface Rights {
  /** Opening a new client record: intake, Owner and Operations. */
  intake: boolean;
  /** Profile, coordinator, status and contacts of a client. */
  clientEdit: boolean;
  authorizations: boolean;
  schedule: boolean;
  plans: boolean;
  signatures: boolean;
  crisisLog: boolean;
  /** Staff records, the on-call roster and client teams. */
  staff: boolean;
  /** Worksheets, private-pay customers and invoices: Billing and Operations. The Owner reads them. */
  billing: boolean;
  /** Rates, Regional Centers and the other agency settings: Owner and Operations. Billing reads them. */
  settings: boolean;
  /** Opening, exporting and deleting pay periods: Owner and Operations. */
  payroll: boolean;
  /** Giving training courses to a client's contacts, and taking them back. */
  training: boolean;
  /** PLAT-06: downloading every record and file the agency holds. The Owner alone. */
  dataExport: boolean;
  /** PLAT-13: bringing in clients, contacts, staff and authorizations from a CSV. Owner and Operations. */
  dataImport: boolean;
  /** APPR-02: approve a flagged visit or send it back. */
  approve: boolean;
  /** RPT-01: adding, changing and stopping a client's report schedules. */
  reportDeadlines: boolean;
  /** GOAL-01: adding and changing a client's goals. */
  goals: boolean;
  /** VISIT-18: assigning a person to a Regional Center or community partner. Owner and Operations. */
  placeAssignments: boolean;
  /** CLIENT-09: adding and changing a client's diagnoses. */
  diagnoses: boolean;
  /** Sees every client, so filters by BCBA or person make sense. */
  everyone: boolean;
  /** What the reader may open at all, for tabs and links. */
  see: { visits: boolean; plans: boolean; authorizations: boolean; crisisCalls: boolean; reports: boolean; reportDeadlines: boolean; goals: boolean; diagnoses: boolean; auditLog: boolean; serviceLog: boolean; supervision: boolean };
}

export const rights = cache(async (): Promise<Rights> => {
  const roles = (await currentUser())?.roles ?? [];
  const w = (cap: Parameters<typeof roleCan>[1]) => roleCan(roles, cap, "write");
  return {
    intake: w("referrals"),
    clientEdit: w("client_details"),
    authorizations: w("authorizations"),
    schedule: w("schedule"),
    plans: w("plans"),
    signatures: w("signatures"),
    crisisLog: w("crisis_log"),
    staff: w("staff_records"),
    billing: w("billing_worksheets"),
    settings: w("settings"),
    payroll: w("payroll_export"),
    training: w("training"),
    dataExport: roleCan(roles, "data_export", "read"),
    dataImport: w("data_import"),
    approve: roleCan(roles, "approve_visits", "approve"),
    reportDeadlines: w("report_deadlines"),
    goals: w("goals"),
    diagnoses: w("diagnoses"),
    placeAssignments: w("place_assignments"),
    everyone: clientScopeOf(roles) === "all",
    see: {
      visits: roleCan(roles, "schedule", "read"),
      plans: roleCan(roles, "plans", "read"),
      authorizations: roleCan(roles, "authorizations", "read"),
      crisisCalls: roleCan(roles, "crisis_log", "read"),
      reports: roleCan(roles, "dashboards", "read"),
      reportDeadlines: roleCan(roles, "report_deadlines", "read"),
      goals: roleCan(roles, "goals", "read"),
      diagnoses: roleCan(roles, "diagnoses", "read"),
      auditLog: roleCan(roles, "audit_log", "read"),
      supervision: roleCan(roles, "supervision", "read"),
      // VISIT-16: the log prints the whole note, which billing (billing fields only) does not read.
      serviceLog: roles.some((r) => ROLE_ACCESS.session_notes[r]?.can.includes("read") && ROLE_ACCESS.session_notes[r]?.scope !== "billing_fields"),
    },
  };
});
