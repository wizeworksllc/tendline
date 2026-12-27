// D-161: the lists of service logs and notes inside a record, for every record that has them: the newest three on its
// first tab, and the whole list on a tab of its own. A page gives the record (`scope`), its own address and what the address asks.
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { APPROVAL_SORT_START, APPROVAL_VIEWS, approvalSorts, CLIENT_SERVICES, LIST_SIZES, listSize, TEAM_NOTE_QUERY, TEAM_NOTE_SORT_START, TEAM_NOTE_SORTS, type NoteScope, type ServiceLogScope } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { ClipboardCheck, NotebookPen } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import type { IndexFilter } from "@tendline/ui/index-filters";
import { monthAsked, monthPeriod } from "@tendline/ui/filter-months";
import { ListSearch } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { visitOptions } from "@/app/visits/data";
import { IndexFilters, ListFoot, ListTiles } from "@/components/list-parts";
import { RecordSection } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { listRecordLogs, listRecordNotes, recentLogs, recentNotes } from "./data";
import { FoundLogs, FoundNotes } from "./found";
import { RecordLogsTable } from "./logs-table";
import { noteColumns } from "./notes";
import { RecordNotesTable } from "./notes-table";

/** Rows a list has on a record's first tab (D-62). */
export const SHORT_ROWS = 3;
/** D-161: a list this short needs no search bar and no pages. */
export const ONE_PAGE = LIST_SIZES[0];
export type Asked = Record<string, string | undefined>;

function Empty({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <Card>
      <CardBody>
        <EmptyState size="sm" icon={icon} title={title} description={text} />
      </CardBody>
    </Card>
  );
}

/** The newest service logs of a record, with the way to all of them. Nothing for a reader who may not open the agency's logs. */
export async function RecentLogs({ scope, allHref, action }: { scope: ServiceLogScope; allHref: string; action?: React.ReactNode }) {
  const [list, { lang }] = await Promise.all([recentLogs(scope), getWords()]);
  if (!list) return null;
  const w = listPageWords(lang).record;
  return (
    <RecordSection id="service-logs" title={w.serviceLogs} action={action} all={list.total ? { href: allHref, label: w.seeAll(list.total) } : null} card={false}>
      {list.items.length ? <RecordLogsTable short of={scope.of} items={list.items.slice(0, SHORT_ROWS)} /> : <Empty icon={<ClipboardCheck aria-hidden />} title={w.noLogs} text={w.noLogsText} />}
    </RecordSection>
  );
}

/** VISIT-20: the newest submitted notes of a record. Nothing for a reader who may not read whole notes. */
export async function RecentNotes({ scope, allHref }: { scope: NoteScope; allHref: string }) {
  const [list, { lang }] = await Promise.all([recentNotes(scope), getWords()]);
  if (!list) return null;
  const w = listPageWords(lang).record;
  return (
    <RecordSection id="notes" title={w.notes} all={list.total ? { href: allHref, label: w.seeAll(list.total) } : null} card={false}>
      {list.items.length ? <RecordNotesTable short scope={scope} items={list.items.slice(0, SHORT_ROWS)} /> : <Empty icon={<NotebookPen aria-hidden />} title={w.noNotes} text={w.noNotesText} />}
    </RecordSection>
  );
}

/**
 * Every service log of a record: the search bar, tiles for what is still to do, sorting and pages. It starts on every
 * month (D-139). base: the tab's address. asked: its query. sub: a few words on the first tile ("34 of 48 hours used").
 */
export async function RecordLogs({ scope, base, asked, sub, exportHref }: { scope: ServiceLogScope; base: string; asked: Asked; sub?: string; exportHref?: string | null }) {
  const view = APPROVAL_VIEWS.find((v) => v === asked.view) ?? "all";
  const month = monthAsked(asked.month);
  const filters = { view, month, service: asked.service, staff: scope.of === "staff" ? undefined : asked.staff, sort: asked.sort, size: String(listSize(asked.size)), page: asked.page };
  const [list, whole, options, today, { t, terms, lang, f }] = await Promise.all([listRecordLogs(scope, filters), recentLogs(scope), visitOptions(), readerToday(), getWords()]);
  if (!list || !whole) return null;
  const l = listPageWords(lang);
  const w = l.record;
  const v = t.visits.approvals;
  const columns: Record<string, SortColumn> = {
    client: { key: "client", label: v.client, holds: "text" },
    visit: { key: "visit", label: v.visit, holds: "date" },
    service: { key: "service", label: t.serviceLogs.serviceDone, holds: "text" },
    staff: { key: "staff", label: v.consultant, holds: "text" },
    status: { key: "status", label: t.serviceLogs.statusHead, holds: "status" },
  };
  const sorts = approvalSorts("all").filter((k) => k !== scope.of && columns[k]).map((k) => columns[k]!);
  const bar: IndexFilter[] = [
    { key: "view", label: t.serviceLogs.statusHead, icon: "status", start: "all", options: APPROVAL_VIEWS.map((x) => ({ value: x, label: terms.approvalView[x], count: list.counts[x] })) },
    { key: "service", label: l.logs.service, icon: "kind", options: [{ value: "", label: l.bar.all }, ...CLIENT_SERVICES.map((s) => ({ value: s, label: terms.serviceLong[s] }))] },
    ...(scope.of === "staff" ? [] : [{ key: "staff", label: v.consultant, icon: "staff" as const, options: [{ value: "", label: v.allConsultants }, ...options.staff.map((s) => ({ value: s.id, label: s.name }))] }]),
  ];
  const at = (changes: Asked) => {
    const q = new URLSearchParams(Object.entries({ month, service: asked.service, staff: filters.staff, ...changes }).filter(([, x]) => x) as [string, string][]);
    return q.size ? `${base}?${q}` : base;
  };
  const many = whole.counts.all + whole.counts.todo > ONE_PAGE;
  return (
    <ListSearch>
      <IndexList
        toolbar={many ? <IndexFilters filters={bar} find="findLog" period={monthPeriod(month, today.slice(0, 7), f.month, lang)} sorts={{ columns: sorts, start: APPROVAL_SORT_START[view] }} exportHref={exportHref ?? null} /> : undefined}
        numbers={
          whole.counts.all + whole.counts.todo > 0 ? (
            <ListTiles
              label={w.serviceLogs}
              tiles={[
                { key: "all", label: w.allLogs, value: list.counts.all, ...(sub ? { sub } : {}), tone: "main", href: at({}), on: view === "all" },
                { key: "todo", label: w.toSubmit, value: list.counts.todo, sub: w.toSubmitSub, tone: "short", href: at({ view: "todo" }), on: view === "todo" },
                { key: "review", label: w.toReview, value: list.counts.review, sub: w.toReviewSub, tone: "step", href: at({ view: "review" }), on: view === "review" },
              ]}
            />
          ) : undefined
        }
      >
        <FoundLogs scope={scope} filters={filters} view={view}>
          {list.items.length ? (
            <>
              <RecordLogsTable of={scope.of} items={list.items} view={view} />
              <ListFoot page={list.page} total={list.total} />
            </>
          ) : (
            <Empty icon={<ClipboardCheck aria-hidden />} title={whole.counts.all ? w.noLogMatch : w.noLogs} text={whole.counts.all ? w.noMatchText : w.noLogsText} />
          )}
        </FoundLogs>
      </IndexList>
    </ListSearch>
  );
}

/** VISIT-20: every submitted note of a record, the newest first, with the search bar, sorting and pages. */
export async function RecordNotes({ scope, asked }: { scope: NoteScope; asked: Asked }) {
  const filters = { ...Object.fromEntries(TEAM_NOTE_QUERY.map((k) => [k, asked[k]])), size: String(listSize(asked.size)) };
  const [list, { lang }] = await Promise.all([listRecordNotes(scope, filters), getWords()]);
  if (!list) return null;
  const w = listPageWords(lang).record;
  const columns = noteColumns(lang);
  const sorts = TEAM_NOTE_SORTS.filter((k) => k !== scope.of).map((k) => columns[k]);
  return (
    <ListSearch>
      <IndexList toolbar={list.total > ONE_PAGE ? <IndexFilters filters={[]} find="findNote" sorts={{ columns: sorts, start: TEAM_NOTE_SORT_START }} /> : undefined}>
        <FoundNotes scope={scope} filters={filters}>
          {list.items.length ? (
            <>
              <RecordNotesTable scope={scope} items={list.items} />
              <ListFoot page={list.page} total={list.total} />
            </>
          ) : (
            <Empty icon={<NotebookPen aria-hidden />} title={w.noNotes} text={w.noNotesText} />
          )}
        </FoundNotes>
      </IndexList>
    </ListSearch>
  );
}
