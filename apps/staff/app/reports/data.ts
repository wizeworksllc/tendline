import type {
  AuthorizationsReport,
  BillingReport,
  CredentialsReport,
  CrisisReport,
  IncidentsReport,
  HoursReport,
  MyReportsDue,
  NotesOverdueReport,
  ReferralsReport,
  ReportDeadlinesReport,
  SupervisionReport,
  ReportName,
  ReportTrends,
  TrendRange,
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
  incidents: IncidentsReport;
  deadlines: ReportDeadlinesReport;
  supervision: SupervisionReport;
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
  incidents: [],
  deadlines: ["month", "writer"],
  supervision: ["month"],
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

/** RPT-04: the reader's own reports not met yet, nearest first, for Today. */
export async function myReportsDue(): Promise<MyReportsDue> {
  const res = await api("/me/reports-due");
  if (!res.ok) throw new Error(`GET /me/reports-due failed with ${res.status}`);
  return (await res.json()) as MyReportsDue;
}

/** DASH-03: notes not signed a day after check-out, oldest first. team: only the people the reader supervises. */
export async function overdueNotes(team: boolean): Promise<NotesOverdueReport> {
  const res = await api(`/reports/notes-overdue${team ? "?team=me" : ""}`);
  if (!res.ok) throw new Error(`GET /reports/notes-overdue failed with ${res.status}`);
  return (await res.json()) as NotesOverdueReport;
}

/** DASH-01 (D-106): the Reports home's months of numbers. The API audits the read. */
export async function getTrends(months: TrendRange): Promise<ReportTrends> {
  const res = await api(`/reports/trends?months=${months}`);
  if (!res.ok) throw new Error(`GET /reports/trends failed with ${res.status}`);
  return (await res.json()) as ReportTrends;
}
