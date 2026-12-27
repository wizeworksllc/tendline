// D-161: the lists inside a record, the same for an individual, a community partner and a Regional Center: the newest
// three on its first tab, and the whole list on a tab of its own. A page gives the record (`scope`), the tab's address
// and what the address asks. The office's are in `apps/staff/components/record-lists`.
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { CLIENT_SERVICES, LIST_SIZES, listSize, MY_LOG_SORT_START, MY_LOG_SORTS, NOTE_WRITERS, SERVICE_LOG_OWED_GROUPS, SERVICE_LOG_VIEWS, TEAM_NOTE_QUERY, TEAM_NOTE_SORT_START } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { ClipboardList, NotebookPen } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import type { IndexFilter } from "@tendline/ui/index-filters";
import { monthAsked, monthPeriod } from "@tendline/ui/filter-months";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListFoot, ListTiles } from "@/components/list-parts";
import { RecordSection } from "@/components/record-parts";
import { LogNotices } from "@/components/service-logs/usage";
import { LogsTable } from "@/components/service-logs/logs-table";
import { getWords } from "@/lib/lang";
import { logColumns } from "@/lib/service-logs";
import { readerToday } from "@/lib/zone";
import { noteColumns, noteSorts } from "./columns";
import { listRecordLogs, listRecordNotes, owedLogs, recentLogs, recentNotes, type RecordScope } from "./data";
import { FoundLogs, FoundNotes } from "./found";
import { RecordNotesTable } from "./notes-table";

/** Rows a list has on a record's first tab (D-62). */
export const SHORT_ROWS = 3;
/** D-161: a list this short needs no search bar and no pages. */
export const ONE_PAGE = LIST_SIZES[0];
export type Asked = Record<string, string | undefined>;

/** A list with nothing in it, in the list's own card. */
export function NoRows({ icon, title, text }: { icon?: React.ReactNode; title: string; text?: string }) {
  return (
    <Card>
      <CardBody>
        <EmptyState size="sm" icon={icon} title={title} description={text} />
      </CardBody>
    </Card>
  );
}

/** The reader's newest service logs of a record, with the way to all of them. */
export async function RecentLogs({ scope, allHref }: { scope: RecordScope; allHref: string }) {
  const [list, { t, lang }] = await Promise.all([recentLogs(scope), getWords()]);
  const w = listPageWords(lang).record;
  return (
    <RecordSection id="service-logs" title={t.serviceLogs.yours} all={list.counts.all ? { href: allHref, label: w.seeAll(list.counts.all) } : null} card={false}>
      {list.items.length ? <LogsTable short record={scope.of} list={{ ...list, items: list.items.slice(0, SHORT_ROWS) }} /> : <NoRows icon={<ClipboardList aria-hidden />} title={w.noLogs} text={t.serviceLogs.noneText.all} />}
    </RecordSection>
  );
}

/** VISIT-20: the team's newest submitted notes of a record. Nothing for a role that does not read whole notes. */
export async function RecentNotes({ scope, allHref, action }: { scope: RecordScope; allHref: string; action?: React.ReactNode }) {
  const [list, { t, lang }] = await Promise.all([recentNotes(scope), getWords()]);
  if (!list) return null;
  const w = listPageWords(lang).record;
  return (
    <RecordSection id="notes" title={w.notes} action={action} all={list.total ? { href: allHref, label: w.seeAll(list.total) } : null} card={false}>
      {list.items.length ? <RecordNotesTable short of={scope.of} items={list.items.slice(0, SHORT_ROWS)} /> : <NoRows icon={<NotebookPen aria-hidden />} title={w.noNotes} text={t.teamNotes.noneText} />}
    </RecordSection>
  );
}

/** D-154, D-158: the logs the reader still owes on this record, in the pill over the page. logsHref: the record's own tab. */
export async function OwedLogs({ scope, logsHref }: { scope: RecordScope; logsHref: string }) {
  return <LogNotices attention={await owedLogs(scope)} listHref={`${logsHref}?view=todo`} />;
}

/**
 * Every service log the reader has on a record: the search bar, tiles for what is still to do, sorting and pages. It
 * starts on every month (D-139). base: the tab's address. asked: its query. sub: a few words on the first tile.
 */
export async function RecordLogs({ scope, base, asked, sub }: { scope: RecordScope; base: string; asked: Asked; sub?: string }) {
  const view = SERVICE_LOG_VIEWS.find((v) => v === asked.view) ?? "all";
  const month = monthAsked(asked.month);
  const filters = { view, month, service: asked.service, sort: asked.sort, size: String(listSize(asked.size)), page: asked.page };
  const [list, whole, today, { t, terms, lang, f }] = await Promise.all([listRecordLogs(scope, filters), recentLogs(scope), readerToday(), getWords()]);
  const l = listPageWords(lang);
  const w = l.record;
  const s = t.serviceLogs;
  const columns = logColumns({ lang, t }, w.state);
  const { counts } = list;
  const count = { all: counts.all, todo: SERVICE_LOG_OWED_GROUPS.reduce((n, g) => n + counts[g], 0), review: counts.review, approved: counts.approved };
  const bar: IndexFilter[] = [
    { key: "view", label: w.state, icon: "status", start: "all", options: SERVICE_LOG_VIEWS.map((x) => ({ value: x, label: s.view[x], count: count[x] })) },
    { key: "service", label: l.logs.service, icon: "kind", options: [{ value: "", label: l.bar.all }, ...CLIENT_SERVICES.map((x) => ({ value: x, label: terms.serviceLong[x] }))] },
  ];
  const at = (changes: Asked) => {
    const q = new URLSearchParams(Object.entries({ month, service: asked.service, ...changes }).filter(([, x]) => x) as [string, string][]);
    return q.size ? `${base}?${q}` : base;
  };
  const any = whole.counts.all > 0;
  return (
    <ListSearch>
      <IndexList
        toolbar={
          whole.counts.all > ONE_PAGE ? (
            <IndexFilters filters={bar} find="findLog" period={monthPeriod(month, today.slice(0, 7), f.month, lang)} sorts={{ columns: MY_LOG_SORTS.filter((k) => k !== scope.of).map((k) => columns[k]), start: MY_LOG_SORT_START[view] }} />
          ) : undefined
        }
        numbers={
          any ? (
            <ListTiles
              label={w.serviceLogs}
              tiles={[
                { key: "all", label: w.allLogs, value: count.all, ...(sub ? { sub } : {}), tone: "main", href: at({}), on: view === "all" },
                { key: "todo", label: w.toSubmit, value: count.todo, sub: w.toSubmitSub, tone: "short", href: at({ view: "todo" }), on: view === "todo" },
                { key: "review", label: w.toReview, value: count.review, sub: w.toReviewSub, tone: "step", href: at({ view: "review" }), on: view === "review" },
              ]}
            />
          ) : undefined
        }
      >
        <FoundLogs scope={scope} filters={filters}>
          {list.items.length ? (
            <>
              <LogsTable list={list} record={scope.of} />
              <ListFoot page={list.page} total={list.total} />
            </>
          ) : (
            <NoRows icon={<ClipboardList aria-hidden />} title={any ? w.noLogMatch : w.noLogs} text={any ? w.noMatchText : s.noneText.all} />
          )}
        </FoundLogs>
      </IndexList>
    </ListSearch>
  );
}

/** VISIT-20: every submitted note of a record, the newest first, with the search bar, sorting and pages. One individual's can be narrowed to the reader's own (`?who=mine`). */
export async function RecordNotes({ scope, asked }: { scope: RecordScope; asked: Asked }) {
  const filters = { ...Object.fromEntries(TEAM_NOTE_QUERY.map((k) => [k, asked[k]])), size: String(listSize(asked.size)) };
  const [list, whole, { t, lang }] = await Promise.all([listRecordNotes(scope, filters), recentNotes(scope), getWords()]);
  if (!list || !whole) return null;
  const w = listPageWords(lang).record;
  const columns = noteColumns({ lang, t });
  const who: IndexFilter[] = scope.of === "client" ? [{ key: "who", label: w.writer, icon: "staff", options: NOTE_WRITERS.map((x) => ({ value: x === "everyone" ? "" : x, label: t.clients.notes.who[x] })) }] : [];
  return (
    <ListSearch>
      <IndexList toolbar={whole.total > ONE_PAGE || asked.who ? <IndexFilters filters={who} find="findNote" sorts={{ columns: noteSorts(scope.of).map((k) => columns[k]), start: TEAM_NOTE_SORT_START }} /> : undefined}>
        <FoundNotes scope={scope} filters={filters}>
          {list.items.length ? (
            <>
              <RecordNotesTable of={scope.of} items={list.items} />
              <ListFoot page={list.page} total={list.total} />
            </>
          ) : (
            <NoRows icon={<NotebookPen aria-hidden />} title={whole.total ? w.noNoteMatch : w.noNotes} text={whole.total ? w.noMatchText : t.teamNotes.noneText} />
          )}
        </FoundNotes>
      </IndexList>
    </ListSearch>
  );
}
