import type { Metadata } from "next";
import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { REFERRAL_CLOCK_HOURS, REFERRAL_PAGE_SIZE, REFERRAL_VIEWS } from "@tendline/contracts";
import { CircleCheck, Inbox } from "@tendline/ui/icons";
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

  const due = list.items.filter((r) => r.status === "new");
  const m = list.month;
  const summary = w.summary(REFERRAL_CLOCK_HOURS);
  const monthLine = m.answered ? w.month(f.duration(m.averageMinutes ?? 0), m.late, REFERRAL_CLOCK_HOURS) : w.noneAnswered;

  return (
    <ReferralSearch>
      <div className="flex flex-col gap-5">
        <PageHeader
          title={w.title}
          description={summary}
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

        <StatusTabs
          label={w.statusTabs}
          tabs={REFERRAL_VIEWS.map((v) => ({ label: terms.referralView[v], href: href(v), count: list.counts[v], current: v === view }))}
        >
          <ReferralSearchBox />
        </StatusTabs>

        {list.items.length && detail ? (
          <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className={`flex min-w-0 flex-col gap-3 ${chosen ? "max-xl:hidden" : ""}`}>
              <ReferralsTable items={list.items} selected={detail.id} today={today} query={query} />
              <Pager page={list.page} pageSize={REFERRAL_PAGE_SIZE} total={list.late ?? list.counts[view]} />
              <p className="text-sm text-secondary">
                {view === "open" && due.length > 0 && w.onClock(due.length)}
                {monthLine}
              </p>
            </div>
            <section aria-labelledby="referral-title" className={`min-w-0 xl:sticky xl:top-6 ${chosen ? "" : "max-xl:hidden"}`}>
              <ReferralPanel key={detail.id} referral={detail} bcbas={bcbas} today={today} back={back} />
            </section>
          </div>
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
