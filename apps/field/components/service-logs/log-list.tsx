import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { MyServiceLogRow, MyServiceLogs, ServiceLogView } from "@tendline/contracts";
import { ChevronRight, CircleCheck, ClipboardList } from "@tendline/ui/icons";
import type { Words } from "@/components/today/top-card";
import { clientName } from "@/lib/format";
import { groupLogs, serviceLogsHref, type LogHeading } from "@/lib/service-logs";

const firstName = (name: string) => name.split(" ")[0]!;

/** The row's third line: what is asked, when it is due, or when it was submitted. */
function Said({ log: n, view, today, words: { t, f } }: { log: MyServiceLogRow; view: ServiceLogView; today: string; words: Words }) {
  const w = t.serviceLogs;
  // Under All no heading says where a log stands, so the row does.
  if (view === "all" && n.group === "sent_back") return <span className="font-semibold text-error">{w.askedNoWords(n.sentBack?.by?.name ?? w.office)}</span>;
  if (view === "all" && n.group === "approved") return <span>{n.approvedAt ? w.approved(f.dayTime(n.approvedAt, today)) : w.view.approved}</span>;
  if (n.group === "sent_back") {
    const by = n.sentBack?.by ? firstName(n.sentBack.by.name) : f.label(w.office);
    return <span>{n.sentBack?.comment ? w.asked(by, n.sentBack.comment) : w.askedNoWords(n.sentBack?.by?.name ?? w.office)}</span>;
  }
  if (n.group === "late" && n.dueAt) return <span className="font-semibold text-error">{w.wasDue(f.dayTime(n.dueAt, today))}</span>;
  if (n.group === "to_submit" && n.dueAt) return <span>{w.submitBy(f.dayTime(n.dueAt, today))}</span>;
  if (n.group === "review" && n.submittedAt) return <span>{w.submitted(f.dayTime(n.submittedAt, today))}</span>;
  return null;
}

/** One visit's service log: the whole row opens it (D-64). */
function LogRow({ log: n, view, client, page, shown, today, words }: { log: MyServiceLogRow; view: ServiceLogView; client: string | null; page: number; shown: boolean; today: string; words: Words }) {
  const { t, f } = words;
  return (
    <ListRow className={`row-link-host min-h-16 items-center gap-3 border-t border-base-300 px-4 py-2.5 md:px-5 ${shown ? "xl:bg-primary/10" : ""}`}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
          <Link href={serviceLogsHref(view, { open: n.visit.id, client, page })} className="row-link font-semibold text-base-content no-underline">
            {clientName(n.visit.client)}
          </Link>
          {n.note && <span className="text-sm text-secondary">{t.serviceLogs.noteState[n.note]}</span>}
        </span>
        <span className="text-sm text-secondary">{f.label(f.dayTime(n.visit.scheduledStart, today))}</span>
        {/* D-146: the service and its units, then what was done, one line, whole on hover. */}
        <span className="truncate text-sm">
          {n.visit.service.name}
          {n.visit.units !== null && <span className="text-secondary"> · {f.units(n.visit.units, n.visit.service.unit)}</span>}
        </span>
        <span className="truncate text-sm text-secondary" title={n.servicesPerformed ?? undefined}>{n.servicesPerformed ?? t.serviceLogs.notWritten}</span>
        <span className="text-sm text-secondary">
          <Said log={n} view={view} today={today} words={words} />
        </span>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
    </ListRow>
  );
}

/** VISIT-19 (D-99, D-128): one tab's service logs under their headings. `shown`: the one beside the list from 1280 px. */
export function LogList({ list, shown, words }: { list: MyServiceLogs; shown: string | null; words: Words }) {
  const w = words.t.serviceLogs;
  const view = list.view;
  if (!list.items.length) {
    return (
      <Card>
        <CardBody>
          <EmptyState icon={view === "todo" ? <CircleCheck aria-hidden /> : <ClipboardList aria-hidden />} title={w.none[view]} description={w.noneText[view]} />
        </CardBody>
      </Card>
    );
  }
  const title = (h: LogHeading) => (h === "review" ? w.group.review(list.reviewer?.name ?? null) : h === "approved" ? w.view.approved : w.group[h]);
  return (
    <Card className="overflow-hidden">
      {groupLogs(list.items, list.today, view).map(({ heading, rows }) => (
        <section key={heading} aria-labelledby={`logs-${heading}`}>
          <Heading id={`logs-${heading}`} level={2} size={6} className={`px-4 pt-4 pb-2 text-sm md:px-5 ${heading === "sent_back" || heading === "late" ? "text-error" : "text-secondary"}`}>
            {title(heading)}
          </Heading>
          <List>
            {rows.map((n) => <LogRow key={n.visit.id} log={n} view={view} client={list.client} page={list.page} shown={n.visit.id === shown} today={list.today} words={words} />)}
          </List>
        </section>
      ))}
    </Card>
  );
}
