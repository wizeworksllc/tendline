import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { REFERRAL_PAGE_SIZE, REFERRAL_VIEWS, type ReferralView } from "@tendline/contracts";
import { Inbox } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { ActList } from "@/components/act-list";
import { Pager } from "@/components/pager";
import { StatusTabs } from "@/components/status-tabs";
import { getAiAvailable } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { listRegionalCenters } from "@/app/regional-centers/data";
import { AddReferralDialog } from "./add-dialog";
import { listCoordinators, listReferrals } from "./data";
import { ReferralFormLinkDialog } from "./form-link-dialog";
import { listTodo, referralPage } from "./referrals";
import { ReferralSearch, ReferralSearchBox, ReferralsTable } from "./referrals-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.referrals.title };
}

/** REF-03 to REF-07 (D-117): what to do first, then every referral with its next step. */
export default async function ReferralsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  // Links from before D-117 (an old notice or a bookmark) named the referral here.
  if (raw.referral) redirect(referralPage(encodeURIComponent(raw.referral)));
  const { lang, t, terms, f } = await getWords();
  const w = t.clients.referrals;
  const view = REFERRAL_VIEWS.find((v) => v === raw.view) ?? "open";
  // DASH-02: Today links here with ?due=late to list only the open referrals past their answer time.
  const late = view === "open" && raw.due === "late";
  const [list, can] = await Promise.all([listReferrals(view, raw.page, late ? "late" : undefined), rights()]);
  const { answered, averageMinutes } = list.month;
  const href = (v: ReferralView) => (v === "open" ? "/referrals" : `/referrals?view=${v}`);

  return (
    <ReferralSearch>
      <div className="flex flex-col gap-6">
        <PageHeader
          title={w.title}
          description={w.lede(answered ? f.duration(averageMinutes ?? 0) : null)}
          actions={
            can.intake && (
              <>
                <ReferralFormLinkDialog url={list.formUrl} />
                <AddReferral now={list.now} />
              </>
            )
          }
        />
        <ActList title={t.office.billing.home.todo.title} lines={listTodo(list.todo, can, lang)} />

        {list.late !== null && (
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span>{w.lateOnly(list.late)}</span>
            <Link href="/referrals" className="link link-primary font-semibold">{w.showAllOpen}</Link>
          </p>
        )}

        {/* Four tabs do not fit a phone even when short: there they are one select. */}
        <StatusTabs
          label={w.statusTabs}
          phone="select"
          tabs={REFERRAL_VIEWS.map((v) => ({ label: terms.referralView[v], href: href(v), count: list.counts[v], current: v === view }))}
        >
          <ReferralSearchBox />
        </StatusTabs>

        {list.items.length ? (
          <div className="flex flex-col gap-3">
            <ReferralsTable items={list.items} view={view} today={list.now.day} />
            <Pager page={list.page} pageSize={REFERRAL_PAGE_SIZE} total={list.late ?? list.counts[view]} />
          </div>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<Inbox aria-hidden />} title={w.noneIn[view]} description={terms.referralViewEmpty[view]} />
            </CardBody>
          </Card>
        )}
      </div>
    </ReferralSearch>
  );
}

async function AddReferral({ now }: { now: { day: string; time: string } }) {
  const [centers, coordinators, ai] = await Promise.all([listRegionalCenters(), listCoordinators(), getAiAvailable()]);
  return <AddReferralDialog centers={centers.filter((c) => c.active).map((c) => ({ id: c.id, name: c.name }))} coordinators={coordinators} now={now} ai={ai} />;
}
