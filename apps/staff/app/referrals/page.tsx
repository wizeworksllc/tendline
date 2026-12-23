import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { REFERRAL_PAGE_QUERY, REFERRAL_PAGE_SIZE, REFERRAL_VIEWS, type ReferralPageQuery } from "@tendline/contracts";
import { Inbox, Plus } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { StatStrip } from "@tendline/ui/stat-strip";
import { ActList } from "@/components/act-list";
import { IndexList, IndexNumber, IndexViews } from "@/components/index-parts";
import { Pager } from "@/components/pager";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { ReferralToolbar } from "./filters";
import { listReferrals } from "./data";
import { ReferralFormLinkDialog } from "./form-link-dialog";
import { listTodo, referralPage } from "./referrals";
import { ReferralSearch, ReferralsTable } from "./referrals-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.referrals.title };
}

/**
 * REF-03 to REF-07 (D-117): what to do first, then every referral with its next step.
 * D-131, the index page standard: the header, To do, the number strip (each number sets the filters), the row of
 * filters with the search and the Table/Cards switch, then the list and its pager.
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
  const [list, can] = await Promise.all([listReferrals(status, f.page, late ? "late" : undefined), rights()]);
  const { answered, averageMinutes } = list.month;
  // D-131: the view lives in the address beside the filters, so a shared link opens the same way.
  const cards = f.view === "cards";
  const href = (changes: ReferralPageQuery) => {
    const next = { ...f, view: cards ? "cards" : undefined, page: undefined, ...changes };
    if (next.status === "open") next.status = undefined;
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/referrals${p.size ? `?${p}` : ""}`;
  };
  const view = <IndexViews cards={cards} tableHref={href({ view: undefined, page: f.page })} cardsHref={href({ view: "cards", page: f.page })} words={t.shared.index} />;
  const numbers = [
    { key: "open", title: terms.referralView.open, count: list.counts.open, href: href({ status: undefined, due: undefined }), current: status === "open" && !late },
    { key: "late", title: w.lateDue, count: list.overdue, href: href({ status: undefined, due: "late" }), current: late },
    ...(["waitlisted", "accepted"] as const).map((v) => ({ key: v, title: terms.referralView[v], count: list.counts[v], href: href({ status: v, due: undefined }), current: status === v })),
  ];

  return (
    <ReferralSearch>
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
        <ActList title={t.office.billing.home.todo.title} lines={listTodo(list.todo, can, lang)} />

        <StatStrip label={w.numbers}>
          {numbers.map((n) => (
            // D-131: each number is a link that sets the filters; the one in use is marked.
            <IndexNumber key={n.key} href={n.href} title={n.title} count={n.count} current={n.current} />
          ))}
        </StatStrip>

        {/* D-143: the toolbar is the top of the list's card; in Cards view, a card of its own. */}
        <IndexList
          cards={cards}
          toolbar={
            <ReferralToolbar
              statuses={REFERRAL_VIEWS.map((v) => ({ value: v, label: terms.referralView[v], count: list.counts[v] }))}
              late={status === "open" ? list.overdue : null}
              view={view}
            />
          }
        >
          {list.items.length ? (
            <>
              <ReferralsTable items={list.items} view={status} today={list.now.day} cards={cards} />
              <Pager page={list.page} pageSize={REFERRAL_PAGE_SIZE} total={list.late ?? list.counts[status]} />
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
        </IndexList>
      </div>
    </ReferralSearch>
  );
}
