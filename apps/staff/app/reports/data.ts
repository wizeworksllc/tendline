import type {
  AuthorizationsReport,
  BillingReport,
  CredentialsReport,
  CrisisReport,
  HoursReport,
  NotesOverdueReport,
  ReferralsReport,
  ReportName,
  TrainingReport,
  VerificationReport,
} from "@tendline/contracts";
import { api } from "@/lib/api";

export interface ReportData {
  hours: HoursReport;
  verification: VerificationReport;
  referrals: ReferralsReport;
  authorizations: AuthorizationsReport;
  billing: BillingReport;
  crisis: CrisisReport;
  credentials: CredentialsReport;
  training: TrainingReport;
}

/** The filters each report reads from the address. Anything else is dropped before it reaches the API. */
export const REPORT_FILTERS: Record<ReportName, readonly string[]> = {
  hours: ["month", "region", "staff"],
  verification: ["month"],
  referrals: ["month"],
  authorizations: ["days"],
  billing: ["months", "center"],
  crisis: ["month", "outcome"],
  credentials: ["type"],
  training: ["course"],
};

/** The filters of a report that are set in the address. */
export function reportQuery(name: ReportName, raw: Record<string, string | string[] | undefined>): Record<string, string> {
  return Object.fromEntries(
    REPORT_FILTERS[name].flatMap((k) => {
      const v = raw[k];
      return typeof v === "string" && v ? [[k, v.slice(0, 100)]] : [];
    }),
  );
}

/** One report. The API audits the read. */
export async function getReport<N extends ReportName>(name: N, query: Record<string, string>): Promise<ReportData[N]> {
  const params = new URLSearchParams(query);
  const res = await api(`/reports/${name}${params.size ? `?${params}` : ""}`);
  if (!res.ok) throw new Error(`GET /reports/${name} failed with ${res.status}`);
  return (await res.json()) as ReportData[N];
}

/** DASH-03: notes not signed a day after check-out, oldest first. team: only the people the reader supervises. */
export async function overdueNotes(team: boolean): Promise<NotesOverdueReport> {
  const res = await api(`/reports/notes-overdue${team ? "?team=me" : ""}`);
  if (!res.ok) throw new Error(`GET /reports/notes-overdue failed with ${res.status}`);
  return (await res.json()) as NotesOverdueReport;
}
