import type { Metadata } from "next";
import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { REFERRAL_PAGE_SIZE, REFERRAL_VIEWS } from "@tendline/contracts";
import { CircleCheck, Inbox } from "@tendline/ui/icons";
import { ListAndPanel } from "@/components/list-and-panel";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { StatusTabs } from "@/components/status-tabs";
import { getAiAvailable } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { listStaff } from "@/app/clients/data";
import { listRegionalCenters } from "@/app/settings/regional-centers/data";
import { getReferral, listReferrals } from "./data";
import { AddReferralDialog, ReferralFormLinkDialog } from "./dialogs";
import { ReferralPanel } from "./referral-panel";
import { ReferralSearch, ReferralSearchBox, ReferralsTable } from "./referrals-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.referrals.title };
}

/** REF-03 to REF-07: the referral queue, with the 24-hour clock and one referral open beside it. */
export default async function ReferralsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const { t, terms, f } = await getWords();
  const w = t.clients.referrals;
  const view = REFERRAL_VIEWS.find((v) => v === raw.view) ?? "open";
  // DASH-02: Today links here with ?due=late to list only the open referrals past their answer time.
  const late = view === "open" && raw.due === "late";
  const [list, centers, bcbas] = await Promise.all([listReferrals(view, raw.page, late ? "late" : undefined), listRegionalCenters(), listStaff("bcba")]);
  const today = list.now.day;

  const query = new URLSearchParams(Object.entries({ view: view === "open" ? undefined : view, due: late ? "late" : undefined, page: list.page > 1 ? String(list.page) : undefined }).filter(([, v]) => v) as [string, string][]).toString();
  const href = (v: string) => `/referrals${v === "open" ? "" : `?view=${v}`}`;
  const back = `/referrals${query ? `?${query}` : ""}`;

  // The referral in the panel: the one chosen, or the first in the list. On a phone the panel shows only once one is chosen.
  const chosen = raw.referral ? await getReferral(raw.referral) : null;
  const detail = chosen ?? (list.items[0] ? await getReferral(list.items[0].id) : null);

  // REF-04: one short line, as on Approvals: "6 open · 4 late · average answer 2 h 35 min this month."
  const m = list.month;
  const summary = w.summary(list.counts.open, list.overdue, m.answered ? f.duration(m.averageMinutes ?? 0) : null);

  return (
    <ReferralSearch>
      <div className="flex flex-col gap-5">
        {/* Below xl a chosen referral fills the screen: the counts and tabs wait on the list. */}
        <PageHeader
          title={w.title}
          description={<span className={chosen ? "max-xl:hidden" : undefined}>{summary}</span>}
          actions={
            <>
              <ReferralFormLinkDialog url={list.formUrl} />
              <AddReferralDialog centers={centers.filter((c) => c.active).map((c) => ({ id: c.id, label: c.shortName ?? c.name }))} now={list.now} ai={await getAiAvailable()} />
            </>
          }
        />

        {raw.accepted && detail?.status === "accepted" && (
          <Alert color="success" variant="soft">
            <CircleCheck aria-hidden />
            <AlertContent>
              <AlertTitle>{w.acceptedTitle}</AlertTitle>
              <AlertDescription>
                {raw.accepted === "added"
                  ? w.acceptedAdded(`${detail.firstName} ${detail.lastName}`)
                  : w.acceptedNew(`${detail.firstName} ${detail.lastName}`)}
              </AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {list.late !== null && (
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span>{w.lateOnly(list.late)}</span>
            <Link href="/referrals" className="link link-primary font-semibold">{w.showAllOpen}</Link>
          </p>
        )}

        <div className={chosen ? "max-xl:hidden" : "contents"}>
          {/* Four tabs do not fit a phone even when short: there they are one select. */}
          <StatusTabs
            label={w.statusTabs}
            phone="select"
            tabs={REFERRAL_VIEWS.map((v) => ({ label: terms.referralView[v], href: href(v), count: list.counts[v], current: v === view }))}
          >
            <ReferralSearchBox />
          </StatusTabs>
        </div>

        {list.items.length && detail ? (
          <ListAndPanel
            chosen={!!chosen}
            labelledBy="referral-title"
            list={
              <>
                <ReferralsTable items={list.items} selected={detail.id} today={today} query={query} />
                <Pager page={list.page} pageSize={REFERRAL_PAGE_SIZE} total={list.late ?? list.counts[view]} />
              </>
            }
            panel={<ReferralPanel key={detail.id} referral={detail} bcbas={bcbas} today={today} back={back} />}
          />
        ) : (
          <Card>
            <CardBody>
              <EmptyState
                icon={<Inbox aria-hidden />}
                title={w.noneIn[view]}
                description={terms.referralViewEmpty[view]}
              />
            </CardBody>
          </Card>
        )}
      </div>
    </ReferralSearch>
  );
}
