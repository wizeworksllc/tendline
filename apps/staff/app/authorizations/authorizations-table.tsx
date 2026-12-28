import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { AUTH_ENDING_ALERT_DAYS, AUTHORIZATION_SORT_START, type AuthorizationRow, type AuthorizationSort } from "@tendline/contracts";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { UnitsLeft } from "@/components/units-left";
import { fullName } from "@/lib/clients";
import { daysUntil } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { authorizationPage, centerName, markState } from "./authorizations";

// Where the columns fit. A narrower list says the service under the individual, and then loses the center and the state.
const SERVICE = "@max-4xl:hidden";
const CENTER = "@max-5xl:hidden";
const STATUS = "@xl:@max-2xl:hidden";

/** AUTH-08 (D-171): whose it is, what for, what is left, when it ends and where it stands. A row opens it beside the list. */
export async function AuthorizationsTable({ items, columns: col, today }: { items: AuthorizationRow[]; columns: Record<AuthorizationSort, SortColumn<AuthorizationSort>>; today: string }) {
  const { t, f } = await getWords();
  const w = t.authorizations;
  const head = (key: AuthorizationSort, className?: string) => <SortHead column={col[key]} start={AUTHORIZATION_SORT_START} {...(className ? { className } : {})} />;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            {head("client")}
            {head("service", SERVICE)}
            {head("center", CENTER)}
            {head("left")}
            {head("ends")}
            {head("status", STATUS)}
            <OpenHead label={w.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((a) => {
            const name = fullName(a.client);
            const state = markState(a, today, t);
            const days = daysUntil(a.endDate, today);
            const soon = a.open && days <= AUTH_ENDING_ALERT_DAYS;
            const asked = a.open && a.status === "renewal_requested" && a.renewalRequestedOn;
            return (
              <RowShown key={a.id} id={a.id}>
                <tr className="row-link-host">
                  <th scope="row" className="max-w-64 font-normal @max-xl:max-w-none @max-xl:basis-full">
                    <span className="flex min-w-0 items-center gap-3">
                      <PersonAvatar name={name} photoId={null} size="sm" label={false} className="flex-none" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="flex min-w-0 items-center justify-between gap-2">
                          <Link href={authorizationPage(a.id)} scroll={false} className="row-link min-w-0 truncate font-semibold" aria-label={w.openOne(name, a.number)}>{name}</Link>
                          <span className="flex-none @xl:hidden"><StateLabel text={state.text} tone={state.tone} size="sm" /></span>
                        </span>
                        <span className="truncate text-sm text-secondary @max-4xl:hidden">{a.bcba?.name}</span>
                        <span className="truncate text-sm text-secondary @4xl:hidden">{a.service.name}</span>
                      </span>
                    </span>
                  </th>
                  <td className={`max-w-56 ${SERVICE}`}>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold" title={a.service.name}>{a.service.name}</span>
                      <span className="truncate text-sm text-secondary tabular-nums">{a.number}</span>
                    </span>
                  </td>
                  <td className={`whitespace-nowrap ${CENTER}`} title={a.center.name}>{centerName(a.center)}</td>
                  <td className="@max-xl:flex-1"><UnitsLeft of={a} low={a.low} t={t} f={f} /></td>
                  <td>
                    <span className="flex flex-col whitespace-nowrap tabular-nums @max-xl:items-end">
                      <span className={a.open ? "" : "text-secondary"}>{f.date(a.endDate)}</span>
                      {a.open && <span className={`text-sm ${soon ? "font-semibold text-warning" : "text-secondary"}`}>{w.daysLeft(days)}</span>}
                    </span>
                  </td>
                  <td className={`@max-xl:hidden ${STATUS}`}>
                    <span className="flex flex-col items-start gap-0.5">
                      <StateLabel text={state.text} tone={state.tone} />
                      {asked && <span className="text-sm text-secondary">{f.dateShort(asked)}</span>}
                    </span>
                  </td>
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
