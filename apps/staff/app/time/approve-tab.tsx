import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { listSort, TIME_REVIEW_SORT_START, TIME_REVIEW_SORTS, TIME_REVIEW_VIEWS, type StaffRole, type TimeReviewView } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { Clock, MousePointerClick } from "@tendline/ui/icons";
import Link from "next/link";
import { IndexList } from "@tendline/ui/index-parts";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { ListAndPanel, SidePanel } from "@/components/list-and-panel";
import { ApproveList, type ApproveGroup } from "./approve-list";
import { getTimeEntry, getTimeReview } from "./data";
import { ApproveTimeButton, SendBackEntryDialog } from "./dialogs";
import { reviewColumns, tabFilter } from "./filters";
import { EntryDetails, entryState, type Words } from "./parts";

/**
 * TIME-03 (D-103): the entries to decide on, by person, with the open one
 * beside the list: what it was and the rest of that person's day. Waiting
 * entries tick to approve together. `open`: the entry chosen; without one the
 * first shows beside the list on wide screens. D-159: the search bar over both has the status and the person;
 * sorted by day or length, the entries are one run with the person on each row.
 */
export async function ApproveTab({ q, waiting, open, roles, words }: { q: { view: TimeReviewView; staff?: string; sort?: string; size?: string; page?: string }; waiting: number; open?: string; roles: StaffRole[]; words: Words }) {
  const { lang, f, terms } = words;
  const o = hoursWords(lang).office;
  const { view } = q;
  const review = await getTimeReview(q);
  const href = (id?: string) =>
    `/time?${new URLSearchParams(Object.entries({ tab: "approve", ...q, view: view === "waiting" ? undefined : view, open: id }).filter(([, v]) => v) as [string, string][])}`;
  const byPerson = listSort(q.sort, TIME_REVIEW_SORTS, TIME_REVIEW_SORT_START).key === "person";
  const chosen = review.items.find((e) => e.id === open);
  const selected = chosen ?? review.items[0] ?? null;
  const detail = selected ? await getTimeEntry(selected.id) : null;
  const office = roles.includes("owner") || roles.includes("operations");

  const groups: ApproveGroup[] = [];
  for (const e of review.items) {
    let g = byPerson ? groups.find((x) => x.id === e.staff.id) : groups[0];
    if (!g) {
      const boss = review.people.find((p) => p.id === e.staff.id)?.supervisor;
      g = { id: e.staff.id, name: byPerson ? e.staff.name : null, aside: boss ? o.teamOf(boss.name) : o.officeApproves, rows: [] };
      groups.push(g);
    }
    const kind = timeKindName(e.kind, lang);
    const when = `${f.shortDay(e.day)}, ${f.clockRange(e.start, e.end)}`;
    g.rows.push({
      id: e.id,
      kind,
      who: byPerson ? null : e.staff.name,
      line: `${when} · ${e.client ? e.client.name : o.noIndividual}`,
      length: f.duration(e.minutes),
      href: href(e.id),
      current: e.id === selected?.id,
      label: `${kind}, ${e.staff.name}, ${when}`,
      state: view === "waiting" ? null : entryState(e, words),
      note: e.status === "sent_back" ? e.decided?.note : null,
    });
  }

  const bar = (
    <div className={chosen ? "max-xl:hidden" : undefined}>
      <IndexFilters
        filters={[
          tabFilter(waiting, lang),
          { key: "view", label: o.statusShown, icon: "status", start: "waiting", resets: ["open"], options: TIME_REVIEW_VIEWS.map((v) => ({ value: v, label: terms.timeReviewView[v], count: review.counts[v] })) },
          { key: "staff", label: o.person, icon: "staff", resets: ["open"], options: [{ value: "", label: o.everyone }, ...review.people.map((p) => ({ value: p.id, label: p.name }))] },
        ]}
        sorts={{ columns: reviewColumns(lang), start: TIME_REVIEW_SORT_START }}
      />
    </div>
  );
  const who = (
    <p className="text-sm text-secondary">
      {office ? o.whoApprovesAll : o.whoApprovesTeam}
      {view === "waiting" && <>{" "}{o.payrollLine}{" "}{office && <Link href="/billing/payroll" className="link link-primary">{o.goPayroll}</Link>}</>}
    </p>
  );

  if (!selected || !detail) {
    return (
      <div className="flex flex-col gap-page">
        {bar}
        <Card>
          <CardBody>
            <EmptyState icon={<Clock aria-hidden />} title={view === "waiting" ? o.noneWaiting : o.noneIn(terms.timeReviewView[view])} description={view === "waiting" ? o.noneWaitingText : undefined} />
          </CardBody>
        </Card>
        {who}
      </div>
    );
  }

  const e = detail.entry;
  const canDecide = !e.paid && e.status !== "sent_back";
  return (
    <div className="flex flex-col gap-page">
    {bar}
    <ListAndPanel
      chosen={!!chosen}
      labelledBy="entry-title"
      list={
        <>
          <IndexList>
            <ApproveList groups={groups} select={view === "waiting"} />
            <ListFoot page={review.page} total={review.total} />
          </IndexList>
          {who}
        </>
      }
      panel={
        <SidePanel
          key={e.id}
          back={href()}
          backLabel={o.back}
          footer={
            canDecide ? (
              <>
                {e.status === "submitted" && <ApproveTimeButton id={e.id} panel />}
                <SendBackEntryDialog entry={e} />
              </>
            ) : undefined
          }
        >
          <EntryDetails
            entry={e}
            supervisor={detail.supervisor?.name ?? null}
            day={{ visits: detail.visits, entries: detail.entries }}
            weekHref={`/time?tab=team&person=${e.staff.id}&week=${e.day}&open=${e.id}`}
            words={words}
          />
        </SidePanel>
      }
    />
    </div>
  );
}

/** Wide screens with nothing chosen yet: where the entry will open. */
export function PickOne({ title, text }: { title: string; text: string }) {
  return (
    <Card className="max-xl:hidden">
      <CardBody>
        <EmptyState icon={<MousePointerClick aria-hidden />} title={title} description={text} />
      </CardBody>
    </Card>
  );
}
