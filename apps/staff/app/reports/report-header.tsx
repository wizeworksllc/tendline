import type { ReportName } from "@tendline/contracts";
import { Heading } from "@wizeworks/silicaui-react";
import { Download } from "@tendline/ui/icons";
import { getWords } from "@/lib/lang";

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
  const { t, terms } = await getWords();
  const params = new URLSearchParams(exportQuery);
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1">
        <Heading level={2} size={4}>{title ?? terms.report[name]}</Heading>
        <p className="max-w-prose text-secondary">{about ?? terms.reportAbout[name]}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        {children}
        <a href={`/reports/${name}/export${params.size ? `?${params}` : ""}`} className="btn" download>
          <Download aria-hidden />
          {t.office.reports.exportCsv}
        </a>
      </div>
    </header>
  );
}
