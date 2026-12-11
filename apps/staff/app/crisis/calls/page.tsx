import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { clientScopeOf, CRISIS_CALL_QUERY, CRISIS_CALL_VIEWS, roleCan } from "@tendline/contracts";
import { PhoneCall } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { StatusTabs } from "@/components/status-tabs";
import { listStaff } from "@/app/clients/data";
import { currentUser } from "@/lib/session";
import { words } from "@/lib/words";
import { BcbaFilter } from "../bcba-filter";
import { CallsTable } from "../calls-table";
import { listCalls, onCallWeek } from "../data";

export const metadata: Metadata = { title: "Crisis calls" };

const PAGE_SIZE = 50;

/** CRISIS-02, CRISIS-04, CRISIS-05: every logged call, or the ones whose follow-up is still open. */
export default async function CallsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f = Object.fromEntries(CRISIS_CALL_QUERY.map((k) => [k, raw[k] || undefined])) as Record<(typeof CRISIS_CALL_QUERY)[number], string | undefined>;
  const view = CRISIS_CALL_VIEWS.find((v) => v === f.view) ?? "open";
  const roles = (await currentUser())?.roles ?? [];
  const canLog = roleCan(roles, "crisis_log", "write");
  // Picking a BCBA only narrows the list for someone who sees every client.
  const pickBcba = clientScopeOf(roles) === "all";
  const [list, bcbas, week] = await Promise.all([
    listCalls({ view, bcba: pickBcba ? f.bcba : undefined, page: f.page }),
    pickBcba ? listStaff("bcba") : Promise.resolve([]),
    onCallWeek(),
  ]);
  const href = (v: string) => {
    const p = new URLSearchParams();
    if (v !== "open") p.set("view", v);
    if (f.bcba) p.set("bcba", f.bcba);
    return `/crisis/calls${p.size ? `?${p}` : ""}`;
  };
  return (
    <div className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/crisis">Crisis line</Link></li>
        <li><span aria-current="page">Calls</span></li>
      </Breadcrumb>
      <PageHeader
        title="Crisis calls"
        description={pickBcba ? "Every call logged to a client's record. Pick a BCBA to see their clients' calls." : "Calls logged for the clients you work with."}
        actions={canLog ? <Link href="/crisis/new" className="btn btn-primary"><PhoneCall aria-hidden />Log a call</Link> : undefined}
      />
      <StatusTabs
        label="Calls shown"
        tabs={CRISIS_CALL_VIEWS.map((v) => ({ label: words.crisisCallView[v], href: href(v), count: list.counts[v], current: v === view }))}
      >
        {pickBcba && <BcbaFilter bcbas={bcbas.map((b) => ({ id: b.id, name: b.name }))} />}
      </StatusTabs>
      <div className="flex min-w-0 flex-col gap-3 @container">
        {list.items.length ? (
          <CallsTable items={list.items} today={week.today.day} wide canMark={canLog} />
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<PhoneCall aria-hidden />} title={`No calls under ${words.crisisCallView[view].toLowerCase()}`} description={words.crisisCallViewEmpty[view]} />
            </CardBody>
          </Card>
        )}
        <Pager page={list.page} pageSize={PAGE_SIZE} total={list.counts[view]} />
      </div>
    </div>
  );
}
