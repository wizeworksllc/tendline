import type { ServiceUnit, VisitStatus } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import { doneLine } from "@/lib/service-logs";

/** A visit whose log is due: it began, so an empty log is worth saying. */
const HAS_LOG = new Set<VisitStatus>(["in_progress", "submitted", "sent_back", "approved", "billed", "locked"]);

/**
 * D-146: how every table of visits or service logs says the service: its full name and units, then what was
 * done in one grey line, cut at the end of the cell and whole on hover.
 */
export function ServiceDone({ visit: v, words, f }: { visit: { status: VisitStatus; units: number | null; service: { name: string; unit: ServiceUnit }; servicesPerformed: string | null }; words: StaffWords; f: { units: (n: number, unit: ServiceUnit) => string } }) {
  const done = doneLine(v);
  const line = done ?? (HAS_LOG.has(v.status) ? words.serviceLogs.notWritten : null);
  return (
    <div className="flex min-w-0 flex-col">
      {/* A narrow cell cuts the name, never the units. */}
      <span className="flex min-w-0 whitespace-pre">
        <span className="truncate font-semibold" title={v.service.name}>{v.service.name}</span>
        {v.units !== null && <span className="flex-none text-secondary"> · {f.units(v.units, v.service.unit)}</span>}
      </span>
      {line && <span className="truncate text-sm text-secondary" title={done ?? undefined}>{line}</span>}
    </div>
  );
}
