import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { APPROVAL_LIST_QUERY, APPROVAL_VIEWS, AUTO_APPROVED_DAYS } from "@tendline/contracts";
import { ClipboardCheck } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { StatusTabs } from "@/components/status-tabs";
import { words } from "@/lib/words";
import { getVisit, getVisitNote, visitOptions } from "@/app/visits/data";
import { ApprovalFilters, ApprovalSearch, ApprovalsTable } from "./approvals-table";
import { listApprovals, type ApprovalFilters as Filters } from "./data";
import { ReviewPanel } from "./review-panel";

export const metadata: Metadata = { title: "Approvals" };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** APPR-02, APPR-04: flagged visits to decide on, and automatic approvals to spot-check. */
export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f: Filters = Object.fromEntries(APPROVAL_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const view = APPROVAL_VIEWS.find((v) => v === f.view) ?? "review";
  const [{ items, counts }, options] = await Promise.all([listApprovals({ ...f, view }), visitOptions()]);

  const query = (changes: Partial<Filters>) => {
    const next = { ...f, ...changes };
    return new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
  };
  const href = (changes: Partial<Filters>) => {
    const q = query(changes);
    return `/approvals${q ? `?${q}` : ""}`;
  };
  // The visit in the panel: the one chosen, or the oldest. On a phone the panel shows only once one is chosen.
  const chosen = items.find((v) => v.id === raw.visit);
  const selected = chosen ?? items[0] ?? null;
  const [detail, sessionNote] = selected ? await Promise.all([getVisit(selected.id), getVisitNote(selected.id)]) : [null, null];
  const after = selected ? items[items.indexOf(selected) + 1] ?? items[items.indexOf(selected) - 1] : undefined;
  const next = after ? [query({}), `visit=${after.id}`].filter(Boolean).join("&") : query({});

  const summary = [
    counts.review ? `${plural(counts.review, "visit needs", "visits need")} your review.` : "No visit is waiting for review.",
    counts.sent_back ? `${plural(counts.sent_back, "visit is", "visits are")} back with the consultant.` : "",
    counts.auto ? `${plural(counts.auto, "visit", "visits")} passed every check and ${counts.auto === 1 ? "was" : "were"} approved automatically in the last ${AUTO_APPROVED_DAYS} days.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <ApprovalSearch>
      <div className="flex flex-col gap-5">
        {/* Below xl a chosen visit fills the screen: the counts and filters wait on the list. */}
        <PageHeader title="Approvals" description={<span className={chosen ? "max-xl:hidden" : undefined}>{summary}</span>} />

        <div className={chosen ? "max-xl:hidden" : "contents"}>
        <StatusTabs
          label="Approval status"
          tabs={APPROVAL_VIEWS.map((v) => ({
            label: words.approvalView[v],
            href: href({ view: v === "review" ? undefined : v }),
            count: counts[v],
            current: v === view,
          }))}
        >
          <ApprovalFilters staff={options.staff} />
        </StatusTabs>
        </div>

        {items.length && selected && detail ? (
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className={`flex min-w-0 flex-col gap-3 ${chosen ? "max-xl:hidden" : ""}`}>
              <ApprovalsTable items={items} view={view} selected={selected.id} query={query({})} />
              {view === "review" && counts.auto > 0 && (
                <p className="text-sm text-secondary">
                  {plural(counts.auto, "more visit was", "more visits were")} approved automatically because the card, location and time all matched.{" "}
                  <Link href={href({ view: "auto" })} className="link link-primary font-semibold">View them</Link>
                </p>
              )}
            </div>
            <section aria-labelledby="review-title" className={`min-w-0 xl:sticky xl:top-6 ${chosen ? "" : "max-xl:hidden"}`}>
              <ReviewPanel key={detail.id} visit={detail} note={sessionNote} view={view} next={next} back={href({})} />
            </section>
          </div>
        ) : (
          <Card>
            <CardBody>
              <EmptyState
                icon={<ClipboardCheck aria-hidden />}
                title={f.staff ? "Nothing here for this consultant" : view === "review" ? "All caught up" : `No visits under ${words.approvalView[view].toLowerCase()}`}
                description={words.approvalViewEmpty[view]}
                actions={
                  f.staff ? (
                    <Link href={href({ staff: undefined })} className="btn">Show all consultants</Link>
                  ) : view === "review" && counts.auto ? (
                    <Link href={href({ view: "auto" })} className="btn">Spot-check automatic approvals</Link>
                  ) : undefined
                }
              />
            </CardBody>
          </Card>
        )}
      </div>
    </ApprovalSearch>
  );
}
