import type { ReportName, ReportSchedules } from "@tendline/contracts";
import { Heading } from "@wizeworks/silicaui-react";
import { Download } from "@tendline/ui/icons";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { ScheduleDialog } from "./schedule-dialog";

/** DASH-05: how often the reader gets an email about this report; null for none. */
async function emailedEvery(name: ReportName) {
  const res = await api("/me/report-schedules");
  if (!res.ok) throw new Error(`GET /me/report-schedules failed with ${res.status}`);
  return ((await res.json()) as ReportSchedules).items.find((x) => x.report === name)?.every ?? null;
}

/**
 * A report's title, the question it answers, and its controls: the period, then
 * Export CSV. The export holds what the screen shows, with client initials only.
 */
export async function ReportHeader({
  name,
  title,
  about,
  exportQuery,
  children,
}: {
  name: ReportName;
  /** Replaces the report's name, as in "Hours against target, December to date". */
  title?: string;
  about?: React.ReactNode;
  exportQuery: Record<string, string>;
  children?: React.ReactNode;
}) {
  const [{ t, terms }, every] = await Promise.all([getWords(), emailedEvery(name)]);
  const params = new URLSearchParams(exportQuery);
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1">
        <Heading level={2} size={5}>{title ?? terms.report[name]}</Heading>
        <p className="max-w-prose text-secondary">{about ?? terms.reportAbout[name]}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        {children}
        <ScheduleDialog report={name} every={every} />
        <a href={`/reports/${name}/export${params.size ? `?${params}` : ""}`} className="btn" download>
          <Download aria-hidden />
          {t.office.reports.exportCsv}
        </a>
      </div>
    </header>
  );
}
