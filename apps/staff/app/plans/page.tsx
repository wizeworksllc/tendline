import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { clientScopeOf, PLAN_LIST_QUERY, PLAN_TYPES, PLAN_VIEWS, roleCan } from "@tendline/contracts";
import { FileText } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { StatusTabs } from "@/components/status-tabs";
import { currentUser } from "@/lib/session";
import { words } from "@/lib/words";
import { listStaff } from "@/app/clients/data";
import { listPlans, people, planTemplates, type PlanFilters } from "./data";
import { NewPlanDialog } from "./dialogs";
import { PlanFilters as Filters, PlanSearch, PlansTable } from "./plans-table";

export const metadata: Metadata = { title: "Plans" };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** CLIENT-02: every client's plans, by what needs doing, with versions and signatures. */
export default async function PlansPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f: PlanFilters = Object.fromEntries(PLAN_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const view = PLAN_VIEWS.find((v) => v === f.view) ?? "action";
  const type = PLAN_TYPES.find((t) => t === f.type);
  const roles = (await currentUser())?.roles ?? [];
  const canWrite = roleCan(roles, "plans", "write");
  // Someone who sees only their own clients has no BCBA to pick: the list is already theirs.
  const everyone = clientScopeOf(roles) === "all";
  const bcba = everyone ? f.bcba : undefined;
  const [list, templates, index, bcbas, due] = await Promise.all([
    listPlans({ ...f, bcba, view }),
    planTemplates(),
    canWrite ? people() : Promise.resolve({ clients: [], staff: [] }),
    everyone ? listStaff("bcba") : Promise.resolve([]),
    // The side card counts every plan coming due, whatever type is chosen.
    listPlans({ view: "due", ...(bcba ? { bcba } : {}) }),
  ]);
  const { items, counts, byType, today } = list;

  const href = (changes: Partial<PlanFilters>) => {
    const next = { ...f, ...changes };
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/plans${p.size ? `?${p}` : ""}`;
  };
  const usedTypes = PLAN_TYPES.filter((t) => templates.some((x) => x.type === t) || byType[t] > 0);
  const total = usedTypes.reduce((n, t) => n + byType[t], 0);

  const summary = [
    `${type ? words.planTypePlural[type] : "Crisis plans, FBS plans, assessments and progress reports"} for ${everyone ? "the caseload" : "your clients"}.`,
    counts.action ? `${plural(counts.action, "needs", "need")} action.` : "Nothing needs action.",
    counts.due ? `${plural(counts.due, "plan reaches its", "plans reach their")} review date within 30 days.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <PlanSearch>
      <div className="flex flex-col gap-5">
        <PageHeader title="Plans" description={summary} actions={canWrite ? <NewPlanDialog templates={templates} clients={index.clients} /> : undefined} />

        <StatusTabs
          label="Plans shown"
          tabs={PLAN_VIEWS.map((v) => ({ label: words.planView[v], href: href({ view: v === "action" ? undefined : v }), count: counts[v], current: v === view }))}
        >
          <Filters bcbas={bcbas} />
        </StatusTabs>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_15rem]">
          <div className="flex min-w-0 flex-col gap-3 @container">
            {items.length ? (
              <PlansTable items={items} today={today} can={{ write: canWrite, sign: roleCan(roles, "signatures", "write") }} />
            ) : (
              <Card>
                <CardBody>
                  <EmptyState
                    icon={<FileText aria-hidden />}
                    title={`No plans under ${words.planView[view].toLowerCase()}`}
                    description={words.planViewEmpty[view]}
                    actions={type ? <Link href={href({ type: undefined })} className="btn">Show every type</Link> : undefined}
                  />
                </CardBody>
              </Card>
            )}
            <p className="text-secondary">
              A plan becomes final when everyone listed has signed. Final plans are locked: changes start a new version, and every earlier version stays on the client&apos;s record.
            </p>
          </div>

          <aside aria-label="Plan types" className="flex flex-col gap-5">
            <nav aria-labelledby="by-type" className="flex flex-col gap-1">
              <Heading id="by-type" size={6} className="text-secondary">By type</Heading>
              <List hover>
                <ListRow className="relative justify-between py-2">
                  <Link href={href({ type: undefined })} aria-current={!type ? "page" : undefined} className={`after:absolute after:inset-0 ${!type ? "font-semibold" : ""}`}>
                    Every type
                  </Link>
                  <span className="text-secondary tabular-nums">{total}</span>
                </ListRow>
                {usedTypes.map((t) => (
                  <ListRow key={t} className="relative justify-between py-2">
                    <Link href={href({ type: t })} aria-current={type === t ? "page" : undefined} className={`after:absolute after:inset-0 ${type === t ? "font-semibold" : ""}`}>
                      {words.planTypePlural[t]}
                    </Link>
                    <span className="text-secondary tabular-nums">{byType[t]}</span>
                  </ListRow>
                ))}
              </List>
            </nav>
            {due.counts.due > 0 && (
              <Card>
                <CardBody className="gap-2">
                  <Heading size={5}>Coming due</Heading>
                  <p className="text-secondary">
                    {plural(due.counts.due, "plan reaches its", "plans reach their")} review date in the next 30 days.{canWrite && " Starting a review copies the final plan into a new draft."}
                  </p>
                  <Link href={href({ view: "due", type: undefined })} className="link link-primary font-semibold">See them</Link>
                </CardBody>
              </Card>
            )}
          </aside>
        </div>
      </div>
    </PlanSearch>
  );
}
