import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { clientScopeOf, PLAN_LIST_QUERY, PLAN_TYPES, PLAN_VIEWS, roleCan } from "@tendline/contracts";
import { FileText } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { ActList } from "@/components/act-list";
import { IndexList } from "@/components/index-parts";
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

/**
 * CLIENT-02: every client's plans, by what needs doing, with versions and signatures.
 * D-131, the index page standard: the header, a Needs a look line for the plans coming due, the row of filters
 * (Status, type, BCBA) with the search, then the table. Table only: a plan is worked by where it stands, and a
 * card would hold the same five short facts with fewer of them on screen.
 */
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

  // Short, like Approvals: "31 need action · 8 due for review in 30 days". The filters carry the rest.
  const summary = [counts.action ? w.action(counts.action) : w.noAction, counts.due ? w.due(counts.due) : ""].filter(Boolean).join(" · ");

  // Needs a look: the plans that reach their review date soon, of every type, unless the list shows just those.
  const coming =
    due.counts.due > 0 && !(view === "due" && !type)
      ? [{ key: "due", label: w.comingDue, text: `${w.dueNext(due.counts.due)}${canWrite ? w.reviewCopies : ""}`, act: w.seeThem, href: href({ view: "due", type: undefined }) }]
      : [];

  return (
    <PlanSearch>
      <div className="flex flex-col gap-page">
        <PageHeader title={w.title} description={summary} actions={
            canWrite || canTemplates ? (
              <>
                {canTemplates && <Link href="/settings/plan-templates" className="btn">{w.templates}</Link>}
                {canWrite && <NewPlanDialog templates={templates} clients={index.clients} />}
              </>
            ) : undefined
          }
        />

        <ActList title={w.needsLook} lines={coming} />

        {/* D-143: the toolbar is the top of the list's card. */}
        <div className="flex flex-col gap-3">
          <IndexList
            toolbar={
              <Filters
                statuses={PLAN_VIEWS.map((v) => ({ value: v, label: terms.planView[v], count: counts[v] }))}
                types={[{ value: "", label: w.everyType, count: total }, ...usedTypes.map((pt) => ({ value: pt, label: terms.planTypePlural[pt], count: byType[pt] }))]}
                bcbas={bcbas}
              />
            }
          >
          <div className="min-w-0 @container">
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
          </div>
          </IndexList>
          <p className="text-secondary">{w.footnote}</p>
        </div>
      </div>
    </PlanSearch>
  );
}
