import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { clientScopeOf, CRISIS_CALL_QUERY, CRISIS_CALL_SORT_START, CRISIS_CALL_VIEWS, listSize, roleCan } from "@tendline/contracts";
import { PhoneCall } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexList } from "@tendline/ui/index-parts";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { listStaff } from "@/app/individuals/data";
import { currentUser } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { CallsTable } from "../calls-table";
import { listCalls, onCallWeek } from "../data";
import { callColumns } from "../filters";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.crisis.calls.title };
}

/**
 * CRISIS-02, CRISIS-04, CRISIS-05: every logged call, or the ones whose follow-up is still open.
 * D-131, the index page standard: the header, then Status (it starts on Open follow-up) and, for someone who sees
 * every client, one BCBA's clients, then the table and its foot (D-159). Table only: a call is found by when it came.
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
    listCalls({ view, bcba: pickBcba ? f.bcba : undefined, sort: f.sort, size: String(listSize(f.size)), page: f.page }),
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
          filters={[
            { key: "view", label: w.shown, icon: "status", start: "open", options: CRISIS_CALL_VIEWS.map((v) => ({ value: v, label: terms.crisisCallView[v], count: list.counts[v] })) },
            // CRISIS-05: one BCBA's clients only, kept in the address so a BCBA can keep the link.
            ...(pickBcba ? [{ key: "bcba", label: t.clients.field.bcba, icon: "staff" as const, options: [{ value: "", label: w.allBcbas }, ...bcbas.map((b) => ({ value: b.id, label: b.name }))] }] : []),
          ]}
          sorts={{ columns: Object.values(callColumns(t)), start: CRISIS_CALL_SORT_START }}
        />
        }
      >
        <div className="flex min-w-0 flex-col @container">
          {list.items.length ? (
            <CallsTable items={list.items} today={week.today.day} wide sorted canMark={canLog} />
          ) : (
            <Card>
              <CardBody>
                <EmptyState icon={<PhoneCall aria-hidden />} title={w.none(terms.crisisCallView[view].toLowerCase())} description={terms.crisisCallViewEmpty[view]} />
              </CardBody>
            </Card>
          )}
          <ListFoot page={list.page} total={list.counts[view]} />
        </div>
      </IndexList>
    </div>
  );
}
