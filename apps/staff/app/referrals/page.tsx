import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { REFERRAL_PAGE_QUERY, REFERRAL_SORT_START, REFERRAL_VIEWS, type ReferralPageQuery } from "@tendline/contracts";
import { Inbox, Plus } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { PageAlerts } from "@tendline/ui/alerts";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import type { ListTile } from "@tendline/ui/list-tiles";
import { IndexFilters, IndexViews, ListFoot, ListTiles } from "@/components/list-parts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { referralColumns, referralFilters } from "./filters";
import { listReferrals, type ReferralFilters } from "./data";
import { ReferralFormLinkDialog } from "./form-link-dialog";
import { referralPage, todoGroups } from "./referrals";
import { ReferralResults, ReferralsTable } from "./referrals-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.referrals.title };
}

/**
 * REF-03 to REF-07 (D-117): what to do first, then every referral with its next step.
 * D-131, D-159, the index page standard: the header, the search bar, the tiles (each sets the filters), then the list
 * and its foot. The late next steps wait in the pill.
 */
export default async function ReferralsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  // Links from before D-117 (an old notice or a bookmark) named the referral here.
  if (raw.referral) redirect(referralPage(encodeURIComponent(raw.referral)));
  // Links from before D-131 opened the Add referral dialog here; it is a page of its own now.
  if (raw.open === "add") redirect("/referrals/new");
  // Links from before D-131 put the status under view, which now says Table or Cards.
  const oldStatus = REFERRAL_VIEWS.find((v) => v === raw.view);
  if (oldStatus) redirect(oldStatus === "open" ? "/referrals" : `/referrals?status=${oldStatus}`);
  const { lang, t, terms, f: fmt } = await getWords();
  const w = t.clients.referrals;
  const f: ReferralPageQuery = Object.fromEntries(REFERRAL_PAGE_QUERY.map((k) => [k, raw[k] || undefined]));
  const status = REFERRAL_VIEWS.find((v) => v === f.status) ?? "open";
  // DASH-02: Today links here with ?due=late to list only the open referrals past their answer time.
  const late = status === "open" && f.due === "late";
  const filters: ReferralFilters = { view: status, due: late ? "late" : undefined, sort: f.sort, size: f.size, page: f.page };
  const [list, can] = await Promise.all([listReferrals(filters), rights()]);
  const { answered, averageMinutes } = list.month;
  // D-131: the view lives in the address beside the filters, so a shared link opens the same way.
  const cards = f.view === "cards";
  const href = (changes: ReferralPageQuery) => {
    const next = { ...f, view: cards ? "cards" : undefined, page: undefined, ...changes };
    if (next.status === "open") next.status = undefined;
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/referrals${p.size ? `?${p}` : ""}`;
  };
  const tiles: ListTile[] = [
    { key: "open", label: w.tile.open, value: list.counts.open, sub: w.tile.openSub, tone: "main", href: href({ status: undefined, due: undefined }), on: status === "open" && !late },
    { key: "late", label: w.tile.late, short: w.tile.lateShort, value: list.overdue, sub: w.tile.lateSub, tone: "over", href: href({ status: undefined, due: "late" }), on: late },
    { key: "waitlisted", label: w.tile.waitlisted, short: w.tile.waitlistedShort, value: list.counts.waitlisted, sub: w.tile.waitlistedSub, tone: "step", href: href({ status: "waitlisted", due: undefined }), on: status === "waitlisted" },
    { key: "accepted", label: w.tile.accepted, value: list.counts.accepted, sub: w.tile.acceptedSub(list.todo.noAuthorization), tone: list.todo.noAuthorization ? "short" : "approved", href: href({ status: "accepted", due: undefined }), on: status === "accepted" },
  ];

  return (
    <ListSearch>
      <div className="flex flex-col gap-page">
        <PageHeader
          title={w.title}
          description={w.lede(answered ? fmt.duration(averageMinutes ?? 0) : null)}
          actions={
            can.intake && (
              <>
                <ReferralFormLinkDialog url={list.formUrl} />
                {/* D-131: ten fields or more, so Add referral is a page of its own. */}
                <Link href="/referrals/new" className="btn btn-primary">
                  <Plus aria-hidden />
                  {w.add}
                </Link>
              </>
            )
          }
        />
        <PageAlerts name="referrals" groups={todoGroups(list.todo, can, list.now.day, lang)} />

        <IndexList
          cards={cards}
          toolbar={
            <IndexFilters
              filters={referralFilters(t, {
                statuses: REFERRAL_VIEWS.map((v) => ({ value: v, label: terms.referralView[v], count: list.counts[v] })),
                late: status === "open" ? list.overdue : null,
              })}
              sorts={{ columns: Object.values(referralColumns(t)), start: REFERRAL_SORT_START }}
            >
              <IndexViews cards={cards} tableHref={href({ view: undefined, page: f.page })} cardsHref={href({ view: "cards", page: f.page })} />
            </IndexFilters>
          }
          numbers={<ListTiles label={w.numbers} tiles={tiles} />}
        >
          <ReferralResults filters={filters} cards={cards}>
          {list.items.length ? (
            <>
              <ReferralsTable items={list.items} today={list.now.day} cards={cards} />
              <ListFoot page={list.page} total={list.total} />
            </>
          ) : (
            <Card>
              <CardBody>
                <EmptyState
                  icon={<Inbox aria-hidden />}
                  title={late ? w.noneLate : w.noneIn[status]}
                  description={late ? w.noneLateText : terms.referralViewEmpty[status]}
                  actions={late ? <Link href={href({ due: undefined })} className="btn">{w.showAllOpen}</Link> : undefined}
                />
              </CardBody>
            </Card>
          )}
          </ReferralResults>
        </IndexList>
      </div>
    </ListSearch>
  );
}
