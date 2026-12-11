import type { Metadata } from "next";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { REFERRAL_CLOCK_HOURS, REFERRAL_PAGE_SIZE, REFERRAL_VIEWS } from "@tendline/contracts";
import { CircleCheck, Inbox } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { StatusTabs } from "@/components/status-tabs";
import { duration } from "@/lib/visits";
import { words } from "@/lib/words";
import { listStaff } from "@/app/clients/data";
import { listRegionalCenters } from "@/app/settings/regional-centers/data";
import { getReferral, listReferrals } from "./data";
import { AddReferralDialog, ReferralFormLinkDialog } from "./dialogs";
import { ReferralPanel } from "./referral-panel";
import { ReferralSearch, ReferralSearchBox, ReferralsTable } from "./referrals-table";

export const metadata: Metadata = { title: "Referrals" };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** REF-03 to REF-07: the referral queue, with the 24-hour clock and one referral open beside it. */
export default async function ReferralsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const view = REFERRAL_VIEWS.find((v) => v === raw.view) ?? "open";
  const [list, centers, bcbas] = await Promise.all([listReferrals(view, raw.page), listRegionalCenters(), listStaff("bcba")]);
  const today = list.now.day;

  const query = new URLSearchParams(Object.entries({ view: view === "open" ? undefined : view, page: list.page > 1 ? String(list.page) : undefined }).filter(([, v]) => v) as [string, string][]).toString();
  const href = (v: string) => `/referrals${v === "open" ? "" : `?view=${v}`}`;
  const back = `/referrals${query ? `?${query}` : ""}`;

  // The referral in the panel: the one chosen, or the first in the list. On a phone the panel shows only once one is chosen.
  const chosen = raw.referral ? await getReferral(raw.referral) : null;
  const detail = chosen ?? (list.items[0] ? await getReferral(list.items[0].id) : null);

  const due = list.items.filter((r) => r.status === "new");
  const m = list.month;
  const summary = `New referrals must get a response within ${REFERRAL_CLOCK_HOURS} hours. Contacting the coordinator stops the clock.`;
  const monthLine = m.answered
    ? `Response times this month: average ${duration(m.averageMinutes ?? 0)}, ${m.late ? `${plural(m.late, "referral", "referrals")} over ${REFERRAL_CLOCK_HOURS} hours` : `none over ${REFERRAL_CLOCK_HOURS} hours`}.`
    : "No referral has been answered yet this month.";

  return (
    <ReferralSearch>
      <div className="flex flex-col gap-5">
        <PageHeader
          title="Referrals"
          description={summary}
          actions={
            <>
              <ReferralFormLinkDialog url={list.formUrl} />
              <AddReferralDialog centers={centers.filter((c) => c.active).map((c) => ({ id: c.id, label: c.shortName ?? c.name }))} now={list.now} />
            </>
          }
        />

        {raw.accepted && detail?.status === "accepted" && (
          <Alert color="success" variant="soft">
            <CircleCheck aria-hidden />
            <AlertContent>
              <AlertTitle>Referral accepted</AlertTitle>
              <AlertDescription>
                {raw.accepted === "added"
                  ? `The service is added to the client record of ${detail.firstName} ${detail.lastName}. Open the record to add the authorization.`
                  : `${detail.firstName} ${detail.lastName} is now on the client list. Open the client record to add the authorization and the plan.`}
              </AlertDescription>
            </AlertContent>
          </Alert>
        )}

        <StatusTabs
          label="Referral status"
          tabs={REFERRAL_VIEWS.map((v) => ({ label: words.referralView[v], href: href(v), count: list.counts[v], current: v === view }))}
        >
          <ReferralSearchBox />
        </StatusTabs>

        {list.items.length && detail ? (
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className={`flex min-w-0 flex-col gap-3 ${chosen ? "max-xl:hidden" : ""}`}>
              <ReferralsTable items={list.items} selected={detail.id} today={today} query={query} />
              <Pager page={list.page} pageSize={REFERRAL_PAGE_SIZE} total={list.counts[view]} />
              <p className="text-sm text-secondary">
                {view === "open" && due.length > 0 && `${plural(due.length, "referral is", "referrals are")} on the clock. `}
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
                title={view === "open" ? "No open referrals" : `No ${words.referralView[view].toLowerCase()} referrals`}
                description={words.referralViewEmpty[view]}
              />
            </CardBody>
          </Card>
        )}
      </div>
    </ReferralSearch>
  );
}
