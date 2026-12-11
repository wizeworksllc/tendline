import type { Metadata } from "next";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { MileagePage, MileageRate } from "@tendline/contracts";
import { Car } from "@tendline/ui/icons";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { SettingsPage } from "@/components/settings/settings-page";
import { StateLabel } from "@/components/state-label";
import { perMileDollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { setDeductCommute, setFacilitySessionMileage } from "./actions";
import { getMileage } from "./data";
import { AddRateDialog, EditRulesDialog, RemoveRateDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.mileage.label };
}

/** EXP-01, EXP-02, EXP-04: the rate per mile and how the field app counts miles. */
export default async function MileageSettingsPage() {
  const [page, { t, terms }] = await Promise.all([getMileage(), getWords()]);
  const { rules } = page;
  const w = t.settings.mileage;

  return (
    <SettingsPage title={t.shared.settingsNav.pages.mileage.label} description={w.lede}>
      <section aria-labelledby="mileage-rates" className="flex flex-col gap-3">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <h2 id="mileage-rates">{w.rate}</h2>
          {page.rates.length > 0 && <AddRateDialog first={false} />}
        </div>
        {page.rates.length ? (
          <>
            <Rates page={page} />
            <p className="text-secondary">{w.pastKeep}</p>
          </>
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<Car aria-hidden />} title={w.noRate} description={w.noRateText} actions={<AddRateDialog first />} />
            </CardBody>
          </Card>
        )}
      </section>

      <section aria-labelledby="mileage-rules" className="flex flex-col gap-3">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <h2 id="mileage-rules">{t.settings.rules}</h2>
          <EditRulesDialog rules={rules} />
        </div>
        <Card>
          <CardBody className="divide-y divide-base-300 py-1">
            <Rule label={w.firstTrip} description={terms.mileageStartNote[rules.mileageStart]} value={terms.mileageStart[rules.mileageStart]} />
            <div className="py-4">
              <RuleSwitch label={w.commute} description={w.commuteText} on={rules.mileageDeductCommute} action={setDeductCommute} />
            </div>
            <div className="py-4">
              <RuleSwitch label={w.facility} description={w.facilityText} on={rules.mileageFacilitySessions} action={setFacilitySessionMileage} />
            </div>
            <Rule label={w.flag} description={w.flagText} value={`${rules.mileageFlagPercent}%`} />
          </CardBody>
        </Card>
      </section>

      <section aria-labelledby="mileage-how" className="flex flex-col gap-3">
        <h2 id="mileage-how" className="flex min-h-10 items-center">{w.how}</h2>
        <Card>
          <CardBody>
            <ol className="flex list-decimal flex-col gap-2 pl-5">
              <li>{w.how1}</li>
              <li>{w.how2}</li>
              <li>{w.how3}</li>
              <li>{w.how4}</li>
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

/** Where a rate stands, in the words an authorization uses: in effect, not started or ended. */
function status(rate: MileageRate, page: MileagePage, states: { inEffect: string; notStarted: string; ended: string }) {
  if (rate.id === page.currentRateId) return <StateLabel tone="ok" text={states.inEffect} />;
  if (rate.effectiveFrom > page.today) return <StateLabel tone="muted" text={states.notStarted} />;
  return <span className="text-secondary">{states.ended}</span>;
}

async function Rates({ page }: { page: MileagePage }) {
  const { t, f } = await getWords();
  const s = t.settings;
  const states = t.shared.authorization;
  return (
    <Card>
      <Table wrapperClassName="@container">
        <thead>
          <tr>
            <th scope="col">{s.starts}</th>
            <th scope="col" className="text-right">{s.rate}</th>
            <th scope="col" className="hidden @md:table-cell">{s.status}</th>
            <th scope="col" className="w-px"><span className="sr-only">{s.actions}</span></th>
          </tr>
        </thead>
        <tbody>
          {page.rates.map((r) => (
            <tr key={r.id} className={r.effectiveFrom > page.today || r.id === page.currentRateId ? undefined : "text-secondary"}>
              <td>
                <span className="whitespace-nowrap">{f.date(r.effectiveFrom)}</span>
                {/* Narrow: the status under the date. */}
                <span className="mt-1 flex @md:hidden">{status(r, page, states)}</span>
              </td>
              <td className="text-right font-mono">{perMileDollars(r.rateMills)}</td>
              <td className="hidden @md:table-cell">{status(r, page, states)}</td>
              <td className="whitespace-nowrap text-right">{r.effectiveFrom > page.today && <RemoveRateDialog rate={r} />}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
