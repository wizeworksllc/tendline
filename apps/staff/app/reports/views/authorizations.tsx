import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { REPORT_ENDING_DAYS, type AuthorizationsReport, type EndingAuthorization } from "@tendline/contracts";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import { CircleCheck } from "@tendline/ui/icons";
import { StateLabel, type Tone } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { listName } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { RangeSelect } from "@/components/range-select";
import { ReportHeader } from "../report-header";

type AuthWords = StaffWords["office"]["reports"]["auth"];

/** Where the renewal stands. No renewal in the last 30 days blocks the next month's visits. */
function renewal(a: EndingAuthorization, w: AuthWords, f: StaffFormat): { text: string; tone: Tone } {
  if (a.renewed) return { text: w.renewed, tone: "ok" };
  if (a.renewalRequestedOn) return { text: w.asked(f.dateShort(a.renewalRequestedOn)), tone: "warning" };
  return { text: w.notAsked, tone: a.daysLeft <= 30 ? "error" : "warning" };
}

/** AUTH-04: authorizations of active clients that end soon, soonest first. */
export async function AuthorizationsView({ r, query }: { r: AuthorizationsReport; query: Record<string, string> }) {
  const { t, f } = await getWords();
  const w = t.office.reports.auth;
  const open = r.items.filter((a) => !a.renewed).length;
  return (
    <>
      <ReportHeader name="authorizations" about={w.about(r.days, open)} exportQuery={query}>
        <RangeSelect
          label={w.endingWithin}
          param="days"
          value={String(r.days)}
          fallback={String(REPORT_ENDING_DAYS[0])}
          options={[...REPORT_ENDING_DAYS].sort((a, b) => a - b).map((d) => ({ value: String(d), label: w.next(d) }))}
        />
      </ReportHeader>

      <Card className="@container">
        {r.items.length ? (
          <Table size="sm" stack="lg">
            <thead>
              <tr>
                <th scope="col">{w.client}</th>
                <th scope="col">{w.authorization}</th>
                <th scope="col">{w.ends}</th>
                <th scope="col">{w.units}</th>
                <th scope="col" className="hidden @4xl:table-cell">{w.renewal}</th>
              </tr>
            </thead>
            <tbody>
              {r.items.map((a) => {
                const s = renewal(a, w, f);
                return (
                  <tr key={a.id} className="row-link-host">
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        <Link href={`/clients/${a.client.id}`} className="link link-hover font-semibold row-link">{listName(a.client)}</Link>
                        <span className="text-sm text-secondary">{a.bcba ? w.bcba(a.bcba.name) : w.noBcba}</span>
                        {/* Narrower than a full table: the renewal sits under the client instead of squeezing every column. */}
                        <span className="mt-1 self-start whitespace-nowrap @4xl:hidden"><StateLabel text={s.text} tone={s.tone} /></span>
                      </span>
                    </th>
                    <td data-label={w.authorization}>
                      <span className="flex flex-col gap-0.5">
                        <span className="tabular-nums">{a.number}</span>
                        <span className="text-sm text-secondary">{a.service} · {a.center.shortName ?? a.center.name}</span>
                      </span>
                    </td>
                    <td data-label={w.ends}>
                      <span className="flex flex-col gap-0.5">
                        <span className="whitespace-nowrap tabular-nums">{f.dateShort(a.endDate)}</span>
                        <span className={`text-sm whitespace-nowrap ${a.daysLeft <= 14 ? "font-semibold text-error" : "text-secondary"}`}>{a.daysLeft === 0 ? w.endsToday : w.left(a.daysLeft)}</span>
                      </span>
                    </td>
                    <td data-label={w.units}><UnitsBar used={a.unitsUsed} authorized={a.unitsAuthorized} unit={a.unit} /></td>
                    <td data-label={w.renewal} className="hidden @4xl:table-cell"><StateLabel text={s.text} tone={s.tone} /></td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <EmptyState icon={<CircleCheck aria-hidden />} title={w.emptyTitle(r.days)} description={w.emptyText} />
          </CardBody>
        )}
      </Card>
    </>
  );
}
