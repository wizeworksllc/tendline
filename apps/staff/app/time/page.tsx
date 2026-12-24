import type { Metadata } from "next";
import { roleCan, TIME_PAGE_TABS, TIME_REVIEW_VIEWS, type StaffRole, type TimePageTab, type TimeReviewView } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import { PageHeader } from "@tendline/ui/page-header";
import { pageOf } from "@/lib/page-of";
import { StatusTabs } from "@/components/status-tabs";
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

type Params = { tab?: string; view?: string; open?: string; week?: string; team?: string; person?: string; month?: string; all?: string; page?: string };

/**
 * TIME-01, TIME-03, EXP-05 (D-103): Time and mileage. Whoever approves time
 * (Owner and Operations for everyone, a BCBA for their own team) has four
 * tabs: the entries to approve, the team's week of hours, the month's mileage
 * and expenses, and their own time. Everyone else sees their own time.
 */
export default async function TimePage({ searchParams }: { searchParams: Promise<Params> }) {
  const raw = await searchParams;
  const [user, words] = await Promise.all([currentUser(), getWords()]);
  const { lang, f } = words;
  const o = hoursWords(lang).office;
  const roles = (user?.roles ?? []) as StaffRole[];
  const approves = roleCan(roles, "staff_time", "approve");
  const tab: TimePageTab = approves ? (TIME_PAGE_TABS.find((t) => t === raw.tab) ?? "approve") : "mine";
  const view: TimeReviewView = TIME_REVIEW_VIEWS.find((v) => v === raw.view) ?? "waiting";
  const [mine, review] = await Promise.all([getMyTime(tab === "mine" ? raw.week : undefined), approves ? getTimeReview(tab === "approve" ? view : "waiting", pageOf(raw.page)) : null]);
  // On a phone an open record is the page: the header and tabs wait on the list.
  const alone = !!(raw.open || (tab === "miles" && raw.person));

  const description = review
    ? [review.period ? o.period(f.monthDay(review.period.startsOn), f.monthDay(review.period.endsOn)) : null, o.toApproveN(review.counts.waiting)].filter(Boolean).join(" · ")
    : undefined;

  return (
    <div className="flex flex-col gap-page">
      <div className={alone ? "flex flex-col gap-page max-xl:hidden" : "contents"}>
        <PageHeader
          title={o.title}
          description={description}
          actions={
            <>
              <SetUp page="time" />
              {mine.kinds.length > 0 && <LogTimeDialog kinds={mine.kinds} clients={mine.clients} today={mine.today} label={o.logMine} />}
            </>
          }
        />
        {review && (
          <StatusTabs
            phone="select"
            label={o.pages}
            tabs={[
              { label: o.tabApprove, short: o.shortApprove, href: "/time", count: review.counts.waiting, current: tab === "approve" },
              { label: o.tabTeam, short: o.shortTeam, href: "/time?tab=team", current: tab === "team" },
              { label: o.tabMiles, short: o.shortMiles, href: "/time?tab=miles", current: tab === "miles" },
              { label: o.tabMine, short: o.shortMine, href: "/time?tab=mine", current: tab === "mine" },
            ]}
          />
        )}
      </div>
      {tab === "approve" && review ? (
        <ApproveTab review={review} view={view} open={raw.open} roles={roles} words={words} />
      ) : tab === "team" ? (
        <TeamTab q={{ week: raw.week, team: raw.team, person: raw.person, open: raw.open }} words={words} />
      ) : tab === "miles" ? (
        <MilesTab q={{ month: raw.month, person: raw.person, all: raw.all }} roles={roles} words={words} />
      ) : (
        <MineTab mine={mine} open={raw.open} tab={approves} words={words} />
      )}
    </div>
  );
}
