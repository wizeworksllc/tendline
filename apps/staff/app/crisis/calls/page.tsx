import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { clientScopeOf, CRISIS_CALL_QUERY, CRISIS_CALL_VIEWS, roleCan } from "@tendline/contracts";
import { PhoneCall } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexFilters } from "@/components/index-filters";
import { IndexList } from "@/components/index-parts";
import { Pager } from "@/components/pager";
import { listStaff } from "@/app/individuals/data";
import { currentUser } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { CallsTable } from "../calls-table";
import { listCalls, onCallWeek } from "../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.crisis.calls.title };
}

const PAGE_SIZE = 50;

/**
 * CRISIS-02, CRISIS-04, CRISIS-05: every logged call, or the ones whose follow-up is still open.
 * D-131, the index page standard: the header, then Status (it starts on Open follow-up) and, for someone who sees
 * every client, one BCBA's clients, then the table and its pager. Table only: a call is found by when it came.
 */
export default async function CallsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const { t, terms } = await getWords();
  const w = t.office.crisis.calls;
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
  return (
    <div className="flex flex-col gap-page">
      <Breadcrumb>
        <li><Link href="/crisis">{t.office.crisis.title}</Link></li>
        <li><span aria-current="page">{w.crumb}</span></li>
      </Breadcrumb>
      <PageHeader
        title={w.title}
        description={w.lede(list.counts.open, list.counts.all)}
        actions={canLog ? <Link href="/crisis/new" className="btn btn-primary"><PhoneCall aria-hidden />{t.office.crisis.logCall}</Link> : undefined}
      />
      {/* D-143: the toolbar is the top of the list's card. */}
      <IndexList
        toolbar={
        <IndexFilters
          path="/crisis/calls"
          title={w.filtersTitle}
          filters={[
            { key: "view", label: w.shown, place: "row", start: "open", options: CRISIS_CALL_VIEWS.map((v) => ({ value: v, label: terms.crisisCallView[v], count: list.counts[v] })) },
            // CRISIS-05: one BCBA's clients only, kept in the address so a BCBA can keep the link.
            ...(pickBcba ? [{ key: "bcba", label: t.clients.field.bcba, place: "wide" as const, options: [{ value: "", label: w.allBcbas }, ...bcbas.map((b) => ({ value: b.id, label: b.name }))] }] : []),
          ]}
        />
        }
      >
        <div className="flex min-w-0 flex-col @container">
          {list.items.length ? (
            <CallsTable items={list.items} today={week.today.day} wide canMark={canLog} />
          ) : (
            <Card>
              <CardBody>
                <EmptyState icon={<PhoneCall aria-hidden />} title={w.none(terms.crisisCallView[view].toLowerCase())} description={terms.crisisCallViewEmpty[view]} />
              </CardBody>
            </Card>
          )}
          <Pager page={list.page} pageSize={PAGE_SIZE} total={list.counts[view]} />
        </div>
      </IndexList>
    </div>
  );
}
