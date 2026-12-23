import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { FieldIncidentTab, IncidentList as List_, IncidentRow } from "@tendline/contracts";
import { ChevronRight, ListTodo, ShieldCheck } from "@tendline/ui/icons";
import { clientText, kindName } from "@/app/incidents/kind";
import type { Words } from "@/components/today/top-card";
import { groupIncidents, incidentsHref, type IncidentHeading } from "@/lib/incidents";

/** One incident: the whole row opens it (D-64). */
function Row({ x, view, client, shown, today, words }: { x: IncidentRow; view: FieldIncidentTab; client: string | null; shown: boolean; today: string; words: Words }) {
  const { lang, t, terms, f } = words;
  const w = t.incidents;
  return (
    <ListRow className={`row-link-host min-h-16 items-center gap-3 border-t border-base-300 px-4 py-2.5 md:px-5 ${shown ? "xl:bg-primary/10" : ""}`}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link href={incidentsHref(view, { open: x.id, client })} className="row-link font-semibold text-base-content no-underline">
          {kindName(x.kind, lang, terms)}
        </Link>
        <span className="text-sm text-secondary">{f.label(f.dayTime(x.occurredAt, today))}</span>
        <span className="text-sm text-secondary">{[clientText(x, w) ?? w.noClient, x.mine ? w.youReportedIt : w.reportedBy(x.reportedBy.name), view === "all" && (x.reviewed ? w.view.reviewed : w.view.waiting)].filter(Boolean).join(" · ")}</span>
        {x.myAction && (
          <span className={`flex items-center gap-1.5 text-sm font-semibold ${x.myAction.state === "overdue" ? "text-error" : "text-warning"}`}>
            <ListTodo aria-hidden className="size-4 shrink-0" />
            {w.actionFor(f.shortDay(x.myAction.dueOn))}
          </span>
        )}
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
    </ListRow>
  );
}

/** QA-02 (D-100): one tab's incidents under their headings. `shown`: the one beside the list from 1280 px. */
export function IncidentList({ list, view, client, shown, today, words }: { list: List_; view: FieldIncidentTab; client: string | null; shown: string | null; today: string; words: Words }) {
  const { t, f } = words;
  const w = t.incidents;
  if (!list.items.length) {
    const none = list.counts.all === 0;
    return (
      <Card>
        <CardBody>
          <EmptyState
            icon={<ShieldCheck aria-hidden />}
            title={none ? w.none : view === "waiting" ? w.noneWaiting : w.noneReviewed}
            description={none ? w.noneAtAll : view === "waiting" ? w.noneWaitingText : w.noneReviewedText}
          />
        </CardBody>
      </Card>
    );
  }
  const title = (h: IncidentHeading) => (h === "byYou" ? w.byYou : h === "aboutYours" ? w.aboutYours : f.month(h));
  return (
    <Card className="overflow-hidden">
      {groupIncidents(list.items, view).map(({ heading, rows }) => (
        <section key={heading} aria-labelledby={`incidents-${heading}`}>
          <Heading id={`incidents-${heading}`} level={2} size={6} className="px-4 pt-4 pb-2 text-sm text-secondary md:px-5">
            {title(heading)}
          </Heading>
          <List>
            {rows.map((x) => <Row key={x.id} x={x} view={view} client={client} shown={x.id === shown} today={today} words={words} />)}
          </List>
        </section>
      ))}
    </Card>
  );
}
