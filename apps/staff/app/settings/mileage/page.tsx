import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { MileagePage, MileageRate } from "@tendline/contracts";
import { Car } from "@tendline/ui/icons";
import { PageNote } from "@tendline/ui/page-note";
import { Definitions } from "@/components/definitions";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { SettingsSection, SwitchCard, Used } from "@/components/settings/section";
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
      {!rules.payMiles && (
        <PageNote color="info">
          <p>
            {w.notPaid} <Link href="/settings/consultant-app" className="link font-semibold">{w.notPaidLink}</Link>
          </p>
        </PageNote>
      )}
      <SettingsSection id="mileage-rates" title={w.rate} actions={page.rates.length > 0 ? <AddRateDialog first={false} /> : undefined}>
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
      </SettingsSection>

      <SettingsSection id="mileage-rules" title={t.settings.rules} actions={<EditRulesDialog rules={rules} />}>
        <Definitions
          rows={[
            [w.firstTrip, <Used key="s" value={terms.mileageStart[rules.mileageStart]} where={terms.mileageStartNote[rules.mileageStart]} />],
            [w.flag, <Used key="f" value={`${rules.mileageFlagPercent}%`} where={w.flagWhere} />],
          ]}
        />
        <p className="max-w-prose text-secondary">{w.flagText}</p>
      </SettingsSection>

      <SettingsSection id="mileage-paid" title={w.paid}>
        <SwitchCard>
          <RuleSwitch label={w.commute} description={w.commuteText} on={rules.mileageDeductCommute} action={setDeductCommute} />
          <RuleSwitch label={w.facility} description={w.facilityText} on={rules.mileageFacilitySessions} action={setFacilitySessionMileage} />
        </SwitchCard>
      </SettingsSection>

      <SettingsSection id="mileage-how" title={w.how}>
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
      </SettingsSection>
    </SettingsPage>
  );
}

/** Where a rate stands, in the words an authorization uses: in effect, not started or ended. Always a badge (D-62). */
function status(rate: MileageRate, page: MileagePage, states: { inEffect: string; notStarted: string; ended: string }) {
  if (rate.id === page.currentRateId) return <StateLabel tone="ok" text={states.inEffect} />;
  if (rate.effectiveFrom > page.today) return <StateLabel tone="waiting" text={states.notStarted} />;
  return <StateLabel tone="muted" text={states.ended} />;
}

async function Rates({ page }: { page: MileagePage }) {
  const { t, f } = await getWords();
  const s = t.settings;
  const states = t.shared.authorization;
  return (
    <Card>
      <Table size="sm" wrapperClassName="@container">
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
              <td className="hidden whitespace-nowrap @md:table-cell">{status(r, page, states)}</td>
              <td className="whitespace-nowrap text-right">{r.effectiveFrom > page.today && <RemoveRateDialog rate={r} />}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
