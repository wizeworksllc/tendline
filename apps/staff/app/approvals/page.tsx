import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { APPROVAL_LIST_QUERY, APPROVAL_VIEWS, AUTO_APPROVED_DAYS, roleCan, SERVICE_LOG_PAGE } from "@tendline/contracts";
import { ClipboardCheck } from "@tendline/ui/icons";
import { IndexList } from "@/components/index-parts";
import { ListAndPanel } from "@/components/list-and-panel";
import { PageHeader } from "@tendline/ui/page-header";
import { Pager } from "@/components/pager";
import { getAiAvailable } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { getVisit, getVisitNote, visitOptions } from "@/app/visits/data";
import { ApprovalFilters, ApprovalSearch, ApprovalsTable } from "./approvals-table";
import { listApprovals, type ApprovalFilters as Filters } from "./data";
import { ReviewPanel } from "./review-panel";
import { queueOf } from "./waiting";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.approvals.title };
}

/**
 * APPR-02, APPR-04: flagged visits to decide on, and automatic approvals to spot-check.
 * D-131: the queue's status is a filter (a select with counts that starts on Needs review), not tabs; the
 * review panel beside the list stays as it is. D-139: All is every service log, however old, a page at a time.
 */
export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f: Filters = Object.fromEntries(APPROVAL_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const view = APPROVAL_VIEWS.find((v) => v === f.view) ?? "review";
  const [{ items, counts, ownWaiting, page, total }, options, { t: words, terms }, user, today] = await Promise.all([listApprovals({ ...f, view }), visitOptions(), getWords(), currentUser(), readerToday()]);
  // PLAT-07: the thresholds behind these flags, for those who may open them.
  const rules = roleCan(user?.roles ?? [], "settings", "read");
  const t = words.visits.approvals;

  const query = (changes: Partial<Filters>) => {
    const next = { ...f, ...changes };
    return new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
  };
  const href = (changes: Partial<Filters>) => {
    const q = query(changes);
    return `/approvals${q ? `?${q}` : ""}`;
  };
  // The visit in the panel: the one chosen, or the oldest. On a phone the panel shows only once one is chosen.
  // Under All a search finds visits on other pages, so the one chosen need not be in this page's rows.
  const listed = items.find((v) => v.id === raw.visit);
  const found = !listed && view === "all" && raw.visit && UUID.test(raw.visit) ? await getVisit(raw.visit) : null;
  const chosen = listed ?? found;
  const selected = chosen ?? items[0] ?? null;
  const [detail, sessionNote] = selected ? await Promise.all([getVisit(selected.id), getVisitNote(selected.id)]) : [null, null];
  // Under All each visit gets the panel of the queue it stands in.
  const queue = view === "all" && detail ? queueOf(detail.status, detail.history.at(-1)) : view;
  const ai = queue === "review" && sessionNote?.note ? await getAiAvailable() : false;
  const at = selected ? items.findIndex((v) => v.id === selected.id) : -1;
  const after = at >= 0 ? items[at + 1] ?? items[at - 1] : undefined;
  const next = after ? [query({}), `visit=${after.id}`].filter(Boolean).join("&") : query({});

  // One short line: "28 to review · 6 sent back · 44 approved automatically this week."
  const summary = `${[t.toReview(counts.review), counts.sent_back ? t.sentBackCount(counts.sent_back) : "", counts.auto ? t.autoCount(counts.auto, AUTO_APPROVED_DAYS) : ""]
    .filter(Boolean)
    .join(" · ")}.`;
  const rulesLink = (className: string) => (rules ? <Link href="/settings/visit-verification" className={className}>{t.rules}</Link> : null);

  // D-143: the filters and search are the top of the list's card, beside the open visit's card (D-142).
  const toolbar = <ApprovalFilters statuses={APPROVAL_VIEWS.map((v) => ({ value: v, label: terms.approvalView[v], count: counts[v] }))} staff={options.staff} />;

  return (
    <ApprovalSearch>
      <div className="flex flex-col gap-page">
        {/* Below xl a chosen visit fills the screen: the counts and filters wait on the list. */}
        <PageHeader
          title={t.title}
          description={<span className={chosen ? "max-xl:hidden" : undefined}>{summary}</span>}
          // On a phone the rules wait under the list, so the header holds only the title and the counts.
          actions={rules ? rulesLink("btn max-sm:hidden") : undefined}
        />

        {items.length && selected && detail ? (
          <ListAndPanel
            chosen={!!chosen}
            labelledBy="review-title"
            list={
              <>
              <IndexList toolbar={toolbar}>
              <ApprovalsTable items={items} view={view} selected={selected.id} query={query({})} staff={f.staff} today={today} />
              {view === "all" && <Pager page={page} pageSize={SERVICE_LOG_PAGE} total={total} drops={["visit"]} />}
              </IndexList>
              {view === "review" && counts.auto > 0 && (
                <p className="text-sm text-secondary">
                  {t.autoMore(counts.auto)}{" "}
                  <Link href={href({ view: "auto", page: undefined })} className="link link-primary font-semibold">{t.viewThem}</Link>
                </p>
              )}
              {rulesLink("btn self-start sm:hidden")}
              </>
            }
            panel={
              <ReviewPanel key={detail.id} visit={detail} note={sessionNote} view={queue} next={next} back={href({})} ai={ai} mine={user?.id === detail.staff.id} today={today} />
            }
          />
        ) : (
          <IndexList toolbar={toolbar}>
          <Card>
            <CardBody>
              <EmptyState
                icon={<ClipboardCheck aria-hidden />}
                title={f.staff ? t.nothingForConsultant : view === "review" ? t.caughtUp : words.visits.visits.emptyView(terms.approvalView[view])}
                description={view === "review" && !f.staff && ownWaiting ? t.ownWaiting(ownWaiting) : terms.approvalViewEmpty[view]}
                actions={
                  f.staff ? (
                    <Link href={href({ staff: undefined, page: undefined })} className="btn">{t.showAllConsultants}</Link>
                  ) : view === "review" && counts.auto ? (
                    <Link href={href({ view: "auto", page: undefined })} className="btn">{t.spotCheck}</Link>
                  ) : undefined
                }
              />
            </CardBody>
          </Card>
          </IndexList>
        )}
      </div>
    </ApprovalSearch>
  );
}
