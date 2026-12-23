import Link from "next/link";
import { Alert, AlertActions, AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { ALL_VIEW_PAGE, TIME_REVIEW_VIEWS, type StaffRole, type TimeReview, type TimeReviewView } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { CalendarDays, Clock, MousePointerClick } from "@tendline/ui/icons";
import { FilterPills } from "@/components/filter-pills";
import { ListAndPanel, SidePanel } from "@/components/list-and-panel";
import { Pager } from "@/components/pager";
import { ApproveList, type ApproveGroup } from "./approve-list";
import { getTimeEntry } from "./data";
import { ApproveTimeButton, SendBackEntryDialog } from "./dialogs";
import { EntryDetails, entryState, type Words } from "./parts";

/**
 * TIME-03 (D-103): the entries to decide on, by person, with the open one
 * beside the list: what it was and the rest of that person's day. Waiting
 * entries tick to approve together. `open`: the entry chosen; without one the
 * first shows beside the list on wide screens.
 */
export async function ApproveTab({ review, view, open, roles, words }: { review: TimeReview; view: TimeReviewView; open?: string; roles: StaffRole[]; words: Words }) {
  const { lang, f, terms } = words;
  const o = hoursWords(lang).office;
  const href = (v: TimeReviewView, id?: string) => {
    const p = new URLSearchParams();
    if (v !== "waiting") p.set("view", v);
    if (id && review.page > 1) p.set("page", String(review.page));
    if (id) p.set("open", id);
    const q = p.toString();
    return `/time${q ? `?${q}` : ""}`;
  };
  const chosen = review.items.find((e) => e.id === open);
  const selected = chosen ?? review.items[0] ?? null;
  const detail = selected ? await getTimeEntry(selected.id) : null;
  const office = roles.includes("owner") || roles.includes("operations");

  const groups: ApproveGroup[] = [];
  for (const e of review.items) {
    let g = groups.find((x) => x.id === e.staff.id);
    if (!g) {
      const boss = review.people.find((p) => p.id === e.staff.id)?.supervisor;
      g = { id: e.staff.id, name: e.staff.name, aside: boss ? o.teamOf(boss.name) : o.officeApproves, rows: [] };
      groups.push(g);
    }
    const kind = timeKindName(e.kind, lang);
    const when = `${f.shortDay(e.day)}, ${f.clockRange(e.start, e.end)}`;
    g.rows.push({
      id: e.id,
      kind,
      line: `${when} · ${e.client ? e.client.name : o.noIndividual}`,
      length: f.duration(e.minutes),
      href: href(view, e.id),
      current: e.id === selected?.id,
      label: `${kind}, ${e.staff.name}, ${when}`,
      state: view === "waiting" ? null : entryState(e, words),
      note: e.status === "sent_back" ? e.decided?.note : null,
    });
  }

  const waiting = review.counts.waiting;
  const note =
    view === "waiting" && waiting > 0 ? (
      <Alert color="warning" variant="soft">
        <CalendarDays aria-hidden />
        <AlertContent>
          <AlertTitle>{o.waitNote(waiting, review.period ? f.shortDay(review.period.endsOn) : null)}</AlertTitle>
          <AlertDescription className="max-sm:hidden">{o.payrollLine}</AlertDescription>
        </AlertContent>
        {office && (
          <AlertActions className="max-sm:hidden">
            <Link href="/billing/payroll" className="link link-primary font-semibold">{o.goPayroll}</Link>
          </AlertActions>
        )}
      </Alert>
    ) : null;
  const pills = (
    <FilterPills
      label={o.show}
      pills={TIME_REVIEW_VIEWS.map((v) => ({ label: terms.timeReviewView[v], href: href(v), count: review.counts[v], current: v === view }))}
    />
  );
  const who = <p className="text-sm text-secondary">{office ? o.whoApprovesAll : o.whoApprovesTeam}</p>;

  if (!selected || !detail) {
    return (
      <div className="flex flex-col gap-4">
        {pills}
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
    <ListAndPanel
      chosen={!!chosen}
      labelledBy="entry-title"
      list={
        <>
          {note}
          {pills}
          <ApproveList groups={groups} select={view === "waiting"} />
          {view === "all" && <Pager page={review.page} pageSize={ALL_VIEW_PAGE} total={review.counts.all} drops={["open"]} />}
          {who}
        </>
      }
      panel={
        <SidePanel
          key={e.id}
          back={href(view)}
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
