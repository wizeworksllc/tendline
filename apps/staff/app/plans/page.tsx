import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { clientScopeOf, listSort, PLAN_LIST_QUERY, PLAN_SORT_START, PLAN_SORTS, PLAN_STATUSES, PLAN_TYPES, PLAN_VIEWS, roleCan, sortRows } from "@tendline/contracts";
import { FileText } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { PageAlerts } from "@tendline/ui/alerts";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { clientInitials, fullName } from "@/lib/clients";
import { planState } from "@/lib/plans";
import { currentUser } from "@/lib/session";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { listStaff } from "@/app/individuals/data";
import { listPlans, people, planTemplates, type PlanFilters } from "./data";
import { NewPlanDialog } from "./dialogs";
import { planColumns, planFilters } from "./filters";
import { PlansTable } from "./plans-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.plans.title };
}

/**
 * CLIENT-02: every client's plans, by what needs doing, with versions and signatures.
 * D-131, the index page standard: the header, the alert of the plans to renew, the search bar
 * (Status, type, BCBA), then the table and its foot (D-159). Table only: a plan is worked by where it stands, and a
 * card would hold the same five short facts with fewer of them on screen.
 */
export default async function PlansPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const { lang, t, terms, f: fmt } = await getWords();
  const w = t.clients.plans;
  const f: PlanFilters = Object.fromEntries(PLAN_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const view = PLAN_VIEWS.find((v) => v === f.view) ?? "action";
  const type = PLAN_TYPES.find((pt) => pt === f.type);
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
    // The alert: every plan coming due, whatever the list shows.
    listPlans({ view: "due" }),
  ]);
  const { counts, byType, today } = list;
  const items = sortRows(list.items, listSort(raw.sort, PLAN_SORTS, PLAN_SORT_START), {
    client: (p) => fullName(p.client),
    plan: (p) => p.title,
    status: (p) => PLAN_STATUSES.indexOf(p.status),
    signatures: (p) => (p.signatures.total ? p.signatures.signed / p.signatures.total : null),
    due: (p) => p.reviewDue,
    updated: (p) => `${p.updatedAt.day}T${p.updatedAt.time}`,
  });

  const href = (changes: Partial<PlanFilters>) => {
    const next = { ...f, ...changes };
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/plans${p.size ? `?${p}` : ""}`;
  };
  const usedTypes = PLAN_TYPES.filter((pt) => templates.some((x) => x.type === pt) || byType[pt] > 0);
  const total = usedTypes.reduce((n, t) => n + byType[t], 0);

  // Short, like Approvals: "31 need action · 8 due for review in 30 days". The filters carry the rest.
  const summary = [counts.action ? w.action(counts.action) : w.noAction, counts.due ? w.due(counts.due) : ""].filter(Boolean).join(" · ");

  return (
    <ListSearch>
      <div className="flex flex-col gap-page">
        <PageHeader title={w.title} description={summary} actions={
              <>
                <SetUp page="plans" />
                {canWrite && <NewPlanDialog templates={templates} clients={index.clients} />}
              </>
          }
        />

        <PageAlerts
          name="plans"
          groups={[
            {
              key: "due",
              tone: "warning",
              title: w.dueTitle(due.items.length),
              text: canWrite ? w.dueText : undefined,
              ids: due.items.map((p) => p.id),
              items: due.items.map((p) => ({ id: p.id, title: fullName(p.client), text: p.title, aside: fmt.dateShort(p.reviewDue!), facts: [{ label: t.clients.field.status, value: planState(p, today, lang).text, warn: true }], act: { label: t.shared.index.open, href: `/plans/${p.id}` } })),
              list: { href: "/plans?view=due", label: w.dueList },
            },
          ]}
        />

        <div className="flex flex-col gap-3">
          <IndexList
            toolbar={
              <IndexFilters
                filters={planFilters(t, {
                  statuses: PLAN_VIEWS.map((v) => ({ value: v, label: terms.planView[v], count: counts[v] })),
                  types: [{ value: "", label: w.everyType, count: total }, ...usedTypes.map((pt) => ({ value: pt, label: terms.planTypePlural[pt], count: byType[pt] }))],
                  bcbas,
                })}
                sorts={{ columns: Object.values(planColumns(t)), start: PLAN_SORT_START }}
              />
            }
          >
          <div className="min-w-0 @container">
            {items.length ? (
              <ListRows
                rows={items.map((p) => ({ id: p.id, text: [fullName(p.client), clientInitials(p.client), p.client.uci, p.title].filter(Boolean).join(" ") }))}
                empty={
                  <Card>
                    <EmptyState size="sm" title={w.noMatch} description={w.noMatchText} />
                  </Card>
                }
              >
                <PlansTable items={items} today={today} can={{ write: canWrite, sign: roleCan(roles, "signatures", "write") }} lang={lang} />
              </ListRows>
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
    </ListSearch>
  );
}
