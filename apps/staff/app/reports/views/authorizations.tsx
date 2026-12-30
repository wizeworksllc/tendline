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

/**
 * Where the renewal stands. No renewal in the last 30 days blocks the next month's
 * visits. D-62: the badge is one or two words; the day it was asked reads beside it.
 */
function renewal(a: EndingAuthorization, w: AuthWords, f: StaffFormat): { text: string; tone: Tone; day: string | null } {
  if (a.renewed) return { text: w.stateRenewed, tone: "ok", day: null };
  if (a.renewalRequestedOn) return { text: w.stateAsked, tone: "warning", day: f.dateShort(a.renewalRequestedOn) };
  return { text: w.stateNone, tone: a.daysLeft <= 30 ? "error" : "warning", day: null };
}

/** The renewal badge, with the day it was asked beside it. */
function Renewal({ s }: { s: ReturnType<typeof renewal> }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <StateLabel text={s.text} tone={s.tone} />
      {s.day && <span className="text-sm whitespace-nowrap text-secondary tabular-nums">{s.day}</span>}
    </span>
  );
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
          <Table size="sm" stack="xl">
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
                        <Link href={`/individuals/${a.client.id}`} className="link link-hover font-semibold whitespace-nowrap row-link">{listName(a.client)}</Link>
                        <span className="text-sm text-secondary">{a.bcba ? w.bcba(a.bcba.name) : w.noBcba}</span>
                        {/* Narrower than a full table: the renewal sits under the client instead of squeezing every column. */}
                        <span className="mt-1 self-start @4xl:hidden"><Renewal s={s} /></span>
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
                    <td data-label={w.units}><UnitsBar used={a.unitsUsed} authorized={a.unitsAuthorized} unit={a.unit} period={a.unitsPeriod} /></td>
                    <td data-label={w.renewal} className="hidden @4xl:table-cell"><Renewal s={s} /></td>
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
