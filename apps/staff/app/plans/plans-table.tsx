import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { PLAN_SORT_START, type PlanSort, type PlanSummary } from "@tendline/contracts";
import { staffFormat, staffWords, type Lang } from "@tendline/i18n";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { fullName } from "@/lib/clients";
import { planAction, planState, planWhen, signatureCount, type PlanRights } from "@/lib/plans";
import { planColumns } from "./filters";

/**
 * CLIENT-02: the current version of each plan, with where it stands and the next thing to do.
 * The list holds only plans of clients the reader may see, so it names them in full, as Today and
 * Approvals do (CLIENT-01). One link per row (D-64): the plan's name, stretched over the row; its
 * accessible name says the next step ("Record signatures"), so a second link to the same place is gone.
 */
export function PlansTable({ items, today, can, lang }: { items: PlanSummary[]; today: string; can: PlanRights; lang: Lang }) {
  const t = staffWords(lang);
  const w = t.clients.plans;
  const f = staffFormat(lang);
  const columns = planColumns(t);
  const head = (key: PlanSort, className?: string) => <SortHead column={columns[key]} start={PLAN_SORT_START} {...(className ? { className } : {})} />;
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            {head("client")}
            {head("plan")}
            {head("status")}
            {head("signatures", "hidden @3xl:table-cell")}
            {head("due", "hidden @2xl:table-cell")}
            {head("updated", "hidden @5xl:table-cell")}
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((p) => {
            const next = planAction(p, today, can, lang);
            const name = fullName(p.client);
            return (
              <RowShown key={p.id} id={p.id}>
                <tr className="row-link-host">
                  <th scope="row" className="font-semibold">
                    <span className="flex min-w-0 items-center gap-3">
                      <PersonAvatar name={name} photoId={null} size="sm" label={false} className="flex-none" />
                      <span className="min-w-0 truncate">{name}</span>
                    </span>
                  </th>
                  <td>
                    <Link href={`/plans/${p.id}`} aria-label={w.rowLink(p.title, p.version, name, next)} className="link link-hover row-link">
                      {p.title}
                    </Link>
                    <span className="ml-1.5 text-sm text-secondary tabular-nums">v{p.version}</span>
                  </td>
                  <td className="whitespace-nowrap">
                    <StateLabel {...planState(p, today, lang)} />
                  </td>
                  <td data-label={w.signatures} className="hidden tabular-nums @3xl:table-cell">{signatureCount(p, lang)}</td>
                  <td data-label={w.nextReview} className="hidden whitespace-nowrap @2xl:table-cell">{p.reviewDue ? f.date(p.reviewDue) : <span className="text-secondary">{w.noReview}</span>}</td>
                  <td data-label={w.updated} className="hidden text-secondary @5xl:table-cell">{planWhen(p, today, lang)}</td>
                  <OpenCell />
                </tr>
              </RowShown>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
