import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { roleCan, TIME_PAGE_TABS, TIME_REVIEW_VIEWS, type StaffRole, type TimePageTab, type TimeReviewView } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { PageHeader } from "@tendline/ui/page-header";
import { PageAlerts } from "@tendline/ui/alerts";
import { ListSearch } from "@tendline/ui/list-rows";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { ApproveTab } from "./approve-tab";
import { getMyTime, getTimeReview } from "./data";
import { LogTimeDialog } from "./dialogs";
import { MilesTab } from "./miles-tab";
import { MineTab } from "./mine-tab";
import { TeamTab } from "./team-tab";

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getWords();
  return { title: hoursWords(lang).office.title };
}

type Params = { tab?: string; view?: string; open?: string; week?: string; team?: string; person?: string; month?: string; all?: string; staff?: string; sort?: string; size?: string; page?: string };

/**
 * TIME-01, TIME-03, EXP-05 (D-103): Time and mileage. Whoever approves time
 * (Owner and Operations for everyone, a BCBA for their own team) has four
 * lists, a menu in the search bar (D-159): the team's week of hours, the entries to approve, the month's mileage
 * and expenses, and their own time. Everyone else sees their own time.
 */
export default async function TimePage({ searchParams }: { searchParams: Promise<Params> }) {
  const raw = await searchParams;
  const [user, words] = await Promise.all([currentUser(), getWords()]);
  const { lang, f } = words;
  const o = hoursWords(lang).office;
  const roles = (user?.roles ?? []) as StaffRole[];
  const approves = roleCan(roles, "staff_time", "approve");
  // An address from before D-159 with a view or an open entry, and no tab, is one of To approve. A person's week opens entries too.
  if (approves && !raw.tab && !raw.person && (raw.view || raw.open)) {
    const view = TIME_REVIEW_VIEWS.find((v) => v === raw.view);
    redirect(`/time?${new URLSearchParams({ tab: "approve", ...(view ? { view } : {}), ...(raw.open ? { open: raw.open } : {}) })}`);
  }
  const tab: TimePageTab = approves ? (TIME_PAGE_TABS.find((t) => t === raw.tab) ?? "team") : "mine";
  const view: TimeReviewView = TIME_REVIEW_VIEWS.find((v) => v === raw.view) ?? "waiting";
  const [mine, waiting] = await Promise.all([getMyTime(tab === "mine" ? raw.week : undefined), approves ? getTimeReview({ view: "waiting", sort: "day", size: "100" }) : null]);
  const count = waiting?.counts.waiting ?? 0;
  const closes = waiting?.period ? f.shortDay(waiting.period.endsOn) : null;
  // On a phone an open record is the page: the header and tabs wait on the list.
  const alone = !!(raw.open || (tab === "miles" && raw.person));

  return (
    <div className="flex flex-col gap-page">
      <div className={alone ? "flex flex-col gap-page max-xl:hidden" : "contents"}>
        <PageHeader
          title={o.title}
          description={o.lede}
          actions={
            <>
              <SetUp page="time" />
              {mine.kinds.length > 0 && <LogTimeDialog kinds={mine.kinds} clients={mine.clients} today={mine.today} label={o.logMine} />}
            </>
          }
        />
      </div>
      {/* On To approve the list itself says it. */}
      {waiting && !(tab === "approve" && view === "waiting") && (
        <PageAlerts
          name="time"
          groups={[
            {
              key: "waiting",
              tone: "warning",
              title: o.waitTitle(count),
              short: o.waitShort(count),
              text: o.waitText(closes),
              ids: waiting.items.map((e) => e.id),
              items: waiting.items.map((e) => ({
                id: e.id,
                title: e.staff.name,
                text: timeKindName(e.kind, lang),
                aside: f.shortDay(e.day),
                facts: [{ label: o.length, value: f.duration(e.minutes) }],
                act: { label: words.t.shared.index.open, href: `/time?tab=approve&open=${e.id}` },
              })),
              list: { href: "/time?tab=approve", label: o.waitList },
            },
          ]}
        />
      )}
      {tab === "approve" && waiting ? (
        <ApproveTab q={{ view, staff: raw.staff, sort: raw.sort, size: raw.size, page: raw.page }} waiting={count} open={raw.open} roles={roles} words={words} />
      ) : tab === "team" ? (
        <ListSearch>
          <TeamTab q={{ week: raw.week, team: raw.team, person: raw.person, open: raw.open }} sort={raw.sort} waiting={count} words={words} />
        </ListSearch>
      ) : tab === "miles" ? (
        <ListSearch>
          <MilesTab q={{ month: raw.month, person: raw.person, all: raw.all, sort: raw.sort, size: raw.size, page: raw.page }} waiting={count} roles={roles} words={words} />
        </ListSearch>
      ) : (
        <MineTab mine={mine} open={raw.open} waiting={approves ? count : null} words={words} />
      )}
    </div>
  );
}
