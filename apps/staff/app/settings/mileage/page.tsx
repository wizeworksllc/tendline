import type { Metadata } from "next";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { MileagePage, MileageRate } from "@tendline/contracts";
import { Car } from "@tendline/ui/icons";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { SettingsPage } from "@/components/settings/settings-page";
import { StateLabel } from "@/components/state-label";
import { formatDay, perMileDollars } from "@/lib/format";
import { words } from "@/lib/words";
import { setDeductCommute, setFacilitySessionMileage } from "./actions";
import { getMileage } from "./data";
import { AddRateDialog, EditRulesDialog, RemoveRateDialog } from "./dialogs";

export const metadata: Metadata = { title: "Mileage" };

/** EXP-01, EXP-02, EXP-04: the rate per mile and how the field app counts miles. */
export default async function MileageSettingsPage() {
  const page = await getMileage();
  const { rules } = page;

  return (
    <SettingsPage title="Mileage" description="How mileage is paid. The field app counts the miles from each check-out to the next check-in.">
      <section aria-labelledby="mileage-rates" className="flex flex-col gap-3">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <h2 id="mileage-rates">Rate per mile</h2>
          {page.rates.length > 0 && <AddRateDialog first={false} />}
        </div>
        {page.rates.length ? (
          <>
            <Rates page={page} />
            <p className="text-secondary">Past visits keep the rate on their date. A rate that has started can't be changed or removed.</p>
          </>
        ) : (
          <Card>
            <CardBody>
              <EmptyState
                size="sm"
                icon={<Car aria-hidden />}
                title="No rate per mile yet"
                description="Set the rate before the field app counts miles. Mileage is not paid without one."
                actions={<AddRateDialog first />}
              />
            </CardBody>
          </Card>
        )}
      </section>

      <section aria-labelledby="mileage-rules" className="flex flex-col gap-3">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <h2 id="mileage-rules">Rules</h2>
          <EditRulesDialog rules={rules} />
        </div>
        <Card>
          <CardBody className="divide-y divide-base-300 py-1">
            <Rule label="The first trip starts at" description={words.mileageStartNote[rules.mileageStart]} value={words.mileageStart[rules.mileageStart]} />
            <div className="py-4">
              <RuleSwitch
                label="Take off the usual commute"
                description="The first and last trips of the day subtract the person's usual commute."
                on={rules.mileageDeductCommute}
                action={setDeductCommute}
              />
            </div>
            <div className="py-4">
              <RuleSwitch
                label="Pay the drive to facility sessions"
                description="The drive to a training or consulting session at a facility is paid as mileage, and the next trip of the day starts at the facility. Off, sessions pay hours only."
                on={rules.mileageFacilitySessions}
                action={setFacilitySessionMileage}
              />
            </div>
            <Rule
              label="Flag a visit when miles are edited by more than"
              description="Every edit needs a reason. A bigger edit flags the visit for a supervisor to check."
              value={`${rules.mileageFlagPercent}%`}
            />
          </CardBody>
        </Card>
      </section>

      <section aria-labelledby="mileage-how" className="flex flex-col gap-3">
        <h2 id="mileage-how" className="flex min-h-10 items-center">How miles are worked out</h2>
        <Card>
          <CardBody>
            <ol className="flex list-decimal flex-col gap-2 pl-5">
              <li>Each trip runs from a check-out, or the first trip&apos;s start above, to the next check-in.</li>
              <li>Tendline&apos;s own router finds the road distance between the two places. When the road distance cannot be found, the straight-line distance is used and the trip says it is an estimate.</li>
              <li>Miles are rounded to a tenth of a mile.</li>
              <li>The consultant can change the miles at check-out, with a reason. The worked-out miles stay beside the claimed miles on the visit, and payroll pays the claimed miles.</li>
            </ol>
          </CardBody>
        </Card>
      </section>
    </SettingsPage>
  );
}

function Rule({ label, description, value }: { label: string; description: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <span className="flex flex-col gap-0.5">
        <span className="font-semibold">{label}</span>
        <span className="text-secondary">{description}</span>
      </span>
      <span className="shrink-0 font-semibold sm:text-end">{value}</span>
    </div>
  );
}

function status(rate: MileageRate, page: MileagePage) {
  if (rate.id === page.currentRateId) return <StateLabel tone="ok" text="In effect" />;
  if (rate.effectiveFrom > page.today) return <StateLabel tone="muted" text="Not started" />;
  return <span className="text-secondary">Ended</span>;
}

function Rates({ page }: { page: MileagePage }) {
  return (
    <Card>
      <Table wrapperClassName="@container">
        <thead>
          <tr>
            <th scope="col">Starts</th>
            <th scope="col" className="text-right">Rate</th>
            <th scope="col" className="hidden @md:table-cell">Status</th>
            <th scope="col" className="w-px"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {page.rates.map((r) => (
            <tr key={r.id} className={r.effectiveFrom > page.today || r.id === page.currentRateId ? undefined : "text-secondary"}>
              <td>
                <span className="whitespace-nowrap">{formatDay(r.effectiveFrom)}</span>
                {/* Narrow: the status under the date. */}
                <span className="mt-1 flex @md:hidden">{status(r, page)}</span>
              </td>
              <td className="text-right font-mono">{perMileDollars(r.rateMills)}</td>
              <td className="hidden @md:table-cell">{status(r, page)}</td>
              <td className="whitespace-nowrap text-right">{r.effectiveFrom > page.today && <RemoveRateDialog rate={r} />}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
