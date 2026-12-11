import { Card, Table } from "@wizeworks/silicaui-react";
import type { Authorization } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { authState } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { formatShortDay } from "@/lib/format";
import { ChangeTermsDialog, RenewalButton } from "../dialogs";

const serviceCodes = (a: Authorization) =>
  `${a.service.vendorNumber}, ${a.service.serviceCode}${a.service.subCode ? `-${a.service.subCode}` : ""}`;

/** replacedBy: the version that took this one's place (AUTH-07). */
async function AuthStatus({ a, replacedBy, clientId, actions, today }: { a: Authorization; replacedBy?: Authorization; clientId: string; actions: boolean; today: string }) {
  const { lang } = await getWords();
  if (replacedBy) return <StateLabel text={`Replaced by version ${replacedBy.version}`} tone="muted" />;
  const state = authState(a, today, lang);
  const open = a.status !== "ended";
  return (
    <div className="flex flex-col items-start gap-1">
      <StateLabel {...state} />
      {a.renewalRequestedOn && <span className="text-secondary">Asked {formatShortDay(a.renewalRequestedOn)}</span>}
      {actions && open && (
        <div className="flex flex-wrap gap-2">
          {a.status === "active" && state.tone === "warning" && <RenewalButton clientId={clientId} authId={a.id} />}
          <ChangeTermsDialog clientId={clientId} auth={a} />
        </div>
      )}
    </div>
  );
}

/** A table that stacks each authorization into a block on a narrow screen, so nothing scrolls sideways. */
/** today: the reader's, for "Ends in 3 days". */
export function AuthorizationsTable({ authorizations, clientId, actions, today }: { authorizations: Authorization[]; clientId: string; actions: boolean; today: string }) {
  const successor = new Map(authorizations.filter((a) => a.supersedesId).map((a) => [a.supersedesId!, a]));
  return (
    <Card>
      <Table stack="xl">
        <thead>
          <tr>
            <th scope="col">Service</th>
            <th scope="col">Number</th>
            <th scope="col">Dates</th>
            <th scope="col">Units used</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {authorizations.map((a) => (
            <tr key={a.id}>
              <th scope="row">
                {a.service.name}
                <div className="font-mono font-normal text-secondary">{serviceCodes(a)}</div>
              </th>
              <td data-label="Number">
                <span className="font-mono">{a.number}</span>
                {a.version > 1 && <div className="text-secondary">Version {a.version}</div>}
              </td>
              <td data-label="Dates" className="whitespace-nowrap">
                {formatShortDay(a.startDate)} to {formatShortDay(a.endDate)}
              </td>
              <td>
                <UnitsBar used={a.unitsUsed} authorized={a.unitsAuthorized} unit={a.service.unit} />
              </td>
              <td>
                <AuthStatus a={a} replacedBy={successor.get(a.id)} clientId={clientId} actions={actions} today={today} />
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
