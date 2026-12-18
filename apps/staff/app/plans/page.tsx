import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { clientScopeOf, PLAN_LIST_QUERY, PLAN_TYPES, PLAN_VIEWS, roleCan } from "@tendline/contracts";
import { FileText } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { StatusTabs } from "@/components/status-tabs";
import { currentUser } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { listStaff } from "@/app/individuals/data";
import { listPlans, people, planTemplates, type PlanFilters } from "./data";
import { NewPlanDialog } from "./dialogs";
import { PlanFilters as Filters, PlanSearch, PlansTable } from "./plans-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.plans.title };
}

/** CLIENT-02: every client's plans, by what needs doing, with versions and signatures. */
export default async function PlansPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const { t, terms } = await getWords();
  const w = t.clients.plans;
  const f: PlanFilters = Object.fromEntries(PLAN_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const view = PLAN_VIEWS.find((v) => v === f.view) ?? "action";
  const type = PLAN_TYPES.find((pt) => pt === f.type);
  const roles = (await currentUser())?.roles ?? [];
  const canWrite = roleCan(roles, "plans", "write");
  const canTemplates = roleCan(roles, "settings", "read");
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
  const usedTypes = PLAN_TYPES.filter((pt) => templates.some((x) => x.type === pt) || byType[pt] > 0);
  const total = usedTypes.reduce((n, t) => n + byType[t], 0);

  // Short, like Approvals: "31 need action · 8 due for review in 30 days". The tabs carry the rest.
  const summary = [counts.action ? w.action(counts.action) : w.noAction, counts.due ? w.due(counts.due) : ""].filter(Boolean).join(" · ");

  return (
    <PlanSearch>
      <div className="flex flex-col gap-6">
        <PageHeader title={w.title} description={summary} actions={
            canWrite || canTemplates ? (
              <>
                {canTemplates && <Link href="/settings/plan-templates" className="btn">{w.templates}</Link>}
                {canWrite && <NewPlanDialog templates={templates} clients={index.clients} />}
              </>
            ) : undefined
          }
        />

        <StatusTabs
          label={w.statusTabs}
          tabs={PLAN_VIEWS.map((v) => ({ label: terms.planView[v], short: terms.planViewShort[v], href: href({ view: v === "action" ? undefined : v }), count: counts[v], current: v === view }))}
        >
          <Filters bcbas={bcbas} />
        </StatusTabs>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_15rem]">
          <div className="flex min-w-0 flex-col gap-3 @container">
            {items.length ? (
              <PlansTable items={items} today={today} can={{ write: canWrite, sign: roleCan(roles, "signatures", "write") }} />
            ) : (
              <Card>
                <CardBody>
                  <EmptyState
                    icon={<FileText aria-hidden />}
                    title={w.noneIn[view]}
                    description={terms.planViewEmpty[view]}
                    actions={type ? <Link href={href({ type: undefined })} className="btn">{w.showEveryType}</Link> : undefined}
                  />
                </CardBody>
              </Card>
            )}
            <p className="text-secondary">{w.footnote}</p>
          </div>

          {/* Beside the list from 1024 px; under it, side by side, on a tablet. */}
          <aside aria-label={w.types} className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 lg:grid-cols-1">
            <nav aria-labelledby="by-type" className="flex flex-col gap-1">
              <Heading id="by-type" size={6} className="text-secondary">{w.byType}</Heading>
              <List hover>
                <ListRow className="relative justify-between py-2">
                  <Link href={href({ type: undefined })} aria-current={!type ? "page" : undefined} className={`row-link ${!type ? "font-semibold" : ""}`}>
                    {w.everyType}
                  </Link>
                  <span className="text-secondary tabular-nums">{total}</span>
                </ListRow>
                {usedTypes.map((pt) => (
                  <ListRow key={pt} className="relative justify-between py-2">
                    <Link href={href({ type: pt })} aria-current={type === pt ? "page" : undefined} className={`row-link ${type === pt ? "font-semibold" : ""}`}>
                      {terms.planTypePlural[pt]}
                    </Link>
                    <span className="text-secondary tabular-nums">{byType[pt]}</span>
                  </ListRow>
                ))}
              </List>
            </nav>
            {due.counts.due > 0 && (
              <Card>
                <CardBody className="gap-2">
                  <Heading size={5}>{w.comingDue}</Heading>
                  <p className="text-secondary">
                    {w.dueNext(due.counts.due)}{canWrite && w.reviewCopies}
                  </p>
                  <Link href={href({ view: "due", type: undefined })} className="link link-primary font-semibold">{w.seeThem}</Link>
                </CardBody>
              </Card>
            )}
          </aside>
        </div>
      </div>
    </PlanSearch>
  );
}
