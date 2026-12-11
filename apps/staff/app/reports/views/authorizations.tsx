import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { REPORT_ENDING_DAYS, type AuthorizationsReport, type EndingAuthorization } from "@tendline/contracts";
import { CircleCheck } from "@tendline/ui/icons";
import { StateLabel, type Tone } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { listName } from "@/lib/clients";
import { formatShortDay } from "@/lib/format";
import { RangeSelect } from "@/components/range-select";
import { ReportHeader } from "../report-header";

/** Where the renewal stands. No renewal in the last 30 days blocks the next month's visits. */
function renewal(a: EndingAuthorization): { text: string; tone: Tone } {
  if (a.renewed) return { text: "New authorization on file", tone: "ok" };
  if (a.renewalRequestedOn) return { text: `Renewal asked for ${formatShortDay(a.renewalRequestedOn)}`, tone: "warning" };
  return { text: "No renewal asked for", tone: a.daysLeft <= 30 ? "error" : "warning" };
}

const left = (n: number) => (n === 0 ? "Ends today" : n === 1 ? "1 day left" : `${n} days left`);

/** AUTH-04: authorizations of active clients that end soon, soonest first. */
export function AuthorizationsView({ r, query }: { r: AuthorizationsReport; query: Record<string, string> }) {
  const open = r.items.filter((a) => !a.renewed).length;
  return (
    <>
      <ReportHeader
        name="authorizations"
        about={`Authorizations of active clients that end in the next ${r.days} days, soonest first. ${open} have no new authorization on file yet.`}
        exportQuery={query}
      >
        <RangeSelect
          label="Ending within"
          param="days"
          value={String(r.days)}
          fallback={String(REPORT_ENDING_DAYS[0])}
          options={[...REPORT_ENDING_DAYS].sort((a, b) => a - b).map((d) => ({ value: String(d), label: `Next ${d} days` }))}
        />
      </ReportHeader>

      <Card className="@container">
        {r.items.length ? (
          <Table stack="lg">
            <thead>
              <tr>
                <th scope="col">Client</th>
                <th scope="col">Authorization</th>
                <th scope="col">Ends</th>
                <th scope="col">Units</th>
                <th scope="col">Renewal</th>
              </tr>
            </thead>
            <tbody>
              {r.items.map((a) => {
                const s = renewal(a);
                return (
                  <tr key={a.id}>
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        <Link href={`/clients/${a.client.id}`} className="link link-hover font-semibold">{listName(a.client)}</Link>
                        <span className="text-sm text-secondary">{a.bcba ? `BCBA ${a.bcba.name}` : "No BCBA assigned"}</span>
                      </span>
                    </th>
                    <td data-label="Authorization">
                      <span className="flex flex-col gap-0.5">
                        <span className="tabular-nums">{a.number}</span>
                        <span className="text-sm text-secondary">{a.service} · {a.center.shortName ?? a.center.name}</span>
                      </span>
                    </td>
                    <td data-label="Ends">
                      <span className="flex flex-col gap-0.5">
                        <span className="tabular-nums">{formatShortDay(a.endDate)}</span>
                        <span className={`text-sm ${a.daysLeft <= 14 ? "font-semibold text-error" : "text-secondary"}`}>{left(a.daysLeft)}</span>
                      </span>
                    </td>
                    <td data-label="Units"><UnitsBar used={a.unitsUsed} authorized={a.unitsAuthorized} unit={a.unit} /></td>
                    <td data-label="Renewal"><StateLabel text={s.text} tone={s.tone} /></td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <EmptyState
              icon={<CircleCheck aria-hidden />}
              title={`No authorizations end in the next ${r.days} days`}
              description="Authorizations of active clients show here as their end date comes near."
            />
          </CardBody>
        )}
      </Card>
    </>
  );
}
