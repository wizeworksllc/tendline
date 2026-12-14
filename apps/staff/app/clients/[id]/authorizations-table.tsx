import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { Authorization } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { authState } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { ChangeTermsDialog } from "../dialogs";

const serviceCodes = (a: Authorization) =>
  `${a.service.vendorNumber}, ${a.service.serviceCode}${a.service.subCode ? `-${a.service.subCode}` : ""}`;

/** replacedBy: the version that took this one's place (AUTH-07). */
async function AuthStatus({ a, replacedBy, today }: { a: Authorization; replacedBy?: Authorization; today: string }) {
  const { lang, t, f } = await getWords();
  const w = t.clients.authorizations;
  if (replacedBy) return <StateLabel text={w.replacedBy(replacedBy.version)} tone="muted" />;
  return (
    <div className="flex flex-col items-start gap-1">
      <StateLabel {...authState(a, today, lang)} />
      {a.renewalRequestedOn && <span className="text-sm text-secondary">{w.asked(f.dateShort(a.renewalRequestedOn))}</span>}
    </div>
  );
}

/** The row's actions, in their own last column at the row's end (layout.md, Row actions). Nothing for a replaced or ended one. */
async function AuthActions({ a, replacedBy, clientId, today }: { a: Authorization; replacedBy?: Authorization; clientId: string; today: string }) {
  const { lang, t } = await getWords();
  if (replacedBy || a.status === "ended") return null;
  const renew = a.status === "active" && authState(a, today, lang).tone === "warning";
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {renew && (
        <Link href={`/clients/${clientId}/authorizations#renewal-${a.id}`} className="btn btn-sm max-sm:min-h-11">
          {a.renewalRequests.length ? t.clients.renewal.open : t.clients.renewal.write}
        </Link>
      )}
      <ChangeTermsDialog clientId={clientId} auth={a} />
    </div>
  );
}

/**
 * CLIENT-01, AUTH-03: Overview's short form. Three columns that fit beside the
 * record's side panels with no sideways scroll: the service, with its number
 * and dates on a second line; the units; the state. The codes and the actions
 * stay on the Authorizations tab, where each row opens (D-64).
 */
async function CompactAuthorizations({ authorizations, clientId, today }: { authorizations: Authorization[]; clientId: string; today: string }) {
  const { lang, t, f } = await getWords();
  const w = t.clients.authorizations;
  const k = t.clients.field;
  return (
    <Card>
      <Table size="sm" stack="lg">
        <thead>
          <tr>
            <th scope="col">{k.service}</th>
            <th scope="col">{w.unitsUsed}</th>
            <th scope="col">{k.status}</th>
          </tr>
        </thead>
        <tbody>
          {authorizations.map((a) => (
            <tr key={a.id} className="row-link-host">
              <th scope="row" className="font-normal">
                <Link href={`/clients/${clientId}/authorizations`} className="link link-hover row-link font-semibold">
                  {a.service.name}
                </Link>
                <div className="text-sm text-secondary">
                  <span className="font-mono">{a.number}</span> · <span className="whitespace-nowrap">{k.range(f.dateShort(a.startDate), f.dateShort(a.endDate))}</span>
                </div>
              </th>
              <td data-label={w.unitsUsed}>
                <UnitsBar used={a.unitsUsed} authorized={a.unitsAuthorized} unit={a.service.unit} />
              </td>
              <td className="whitespace-nowrap">
                <StateLabel {...authState(a, today, lang)} />
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

/** A table that stacks each authorization into a block on a narrow screen, so nothing scrolls sideways. */
/** today: the reader's, for "Ends in 3 days". compact: Overview's three-column form. */
export async function AuthorizationsTable({
  authorizations,
  clientId,
  actions,
  today,
  compact = false,
}: {
  authorizations: Authorization[];
  clientId: string;
  actions: boolean;
  today: string;
  compact?: boolean;
}) {
  if (compact) return <CompactAuthorizations authorizations={authorizations} clientId={clientId} today={today} />;
  const { t, f } = await getWords();
  const w = t.clients.authorizations;
  const k = t.clients.field;
  const successor = new Map(authorizations.filter((a) => a.supersedesId).map((a) => [a.supersedesId!, a]));
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <th scope="col">{k.service}</th>
            <th scope="col">{w.number}</th>
            <th scope="col">{w.dates}</th>
            <th scope="col">{w.unitsUsed}</th>
            <th scope="col">{k.status}</th>
            {actions && <th scope="col"><span className="sr-only">{k.actions}</span></th>}
          </tr>
        </thead>
        <tbody>
          {authorizations.map((a) => (
            <tr key={a.id}>
              <th scope="row">
                {a.service.name}
                <div className="font-mono font-normal text-secondary">{serviceCodes(a)}</div>
              </th>
              <td data-label={w.number}>
                <span className="font-mono">{a.number}</span>
                {a.version > 1 && <div className="text-secondary">{k.version(a.version)}</div>}
              </td>
              <td data-label={w.dates} className="whitespace-nowrap">
                {k.range(f.dateShort(a.startDate), f.dateShort(a.endDate))}
              </td>
              <td>
                <UnitsBar used={a.unitsUsed} authorized={a.unitsAuthorized} unit={a.service.unit} />
              </td>
              <td data-label={k.status}>
                <AuthStatus a={a} replacedBy={successor.get(a.id)} today={today} />
              </td>
              {actions && (
                <td className="whitespace-nowrap text-right">
                  <AuthActions a={a} replacedBy={successor.get(a.id)} clientId={clientId} today={today} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
