import type { Metadata } from "next";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { VerificationPage } from "@tendline/contracts";
import { LOCALES, type Lang, type StaffFormat, type StaffWords } from "@tendline/i18n";
import { Definitions } from "@/components/definitions";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { SettingsSection, SwitchCard, Used } from "@/components/settings/section";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { setAutoApprove } from "./actions";
import { getVerification } from "./data";
import { EditChecksDialog, EditReviewsDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["visit-verification"].label };
}

/** "December", from "2026-12", in the reader's language. */
const monthName = (month: string, lang: Lang) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString(LOCALES[lang], { month: "long", timeZone: "UTC" });

/** APPR-01: last month's share, so the switch shows what it does. */
function autoText({ lastMonth }: VerificationPage, w: StaffWords["settings"]["verification"], lang: Lang, f: StaffFormat): string {
  const month = monthName(lastMonth.month, lang);
  if (!lastMonth.approved) return `${w.autoText} ${w.autoNone(month)}`;
  const share = Math.round((lastMonth.automatic / lastMonth.approved) * 100);
  return `${w.autoText} ${w.autoShare(month, share, f.number(lastMonth.automatic), f.number(lastMonth.approved))}`;
}

/** One row of the checks table. Narrow screens show what passes under the check's name. */
function Check({ name, passes, setting }: { name: string; passes: string; setting: React.ReactNode }) {
  return (
    <tr>
      <th scope="row" className="@max-2xl:w-full">
        {name}
        <span className="block font-normal text-secondary @2xl:hidden">{passes}</span>
      </th>
      <td className="hidden text-secondary @2xl:table-cell">{passes}</td>
      <td className="whitespace-nowrap text-right font-semibold">{setting}</td>
    </tr>
  );
}

/** VISIT-02, APPR-01: when a visit passes on its own and when a supervisor looks. */
export default async function VisitVerificationPage() {
  const [page, { lang, t, f }] = await Promise.all([getVerification(), getWords()]);
  const { rules } = page;
  const w = t.settings.verification;

  return (
    <SettingsPage title={t.shared.settingsNav.pages["visit-verification"].label} description={w.lede}>
      <SettingsSection id="checks" title={w.checks} actions={<EditChecksDialog rules={rules} />}>
        <Card>
          <Table size="sm" wrapperClassName="@container">
            <thead>
              <tr>
                <th scope="col">{w.check}</th>
                <th scope="col" className="hidden @2xl:table-cell">{w.passesWhen}</th>
                <th scope="col" className="text-right">{w.limit}</th>
              </tr>
            </thead>
            <tbody>
              <Check name={w.location} passes={w.locationText} setting={`${rules.checkInRadiusMeters} m`} />
              <Check name={w.gps} passes={w.gpsText} setting={`${rules.gpsAccuracyMeters} m`} />
              <Check name={w.schedule} passes={w.scheduleText} setting={`± ${rules.scheduleWindowMinutes} min`} />
              <Check name={w.clock} passes={w.clockText} setting={`${rules.clockSkewMinutes} min`} />
              {/* Every limit is a plain value; this one is set on Mileage, and its words say so. */}
              <Check name={w.mileage} passes={w.mileageText} setting={`${rules.mileageFlagPercent}%`} />
              <Check name={w.card} passes={w.cardText} setting={w.alwaysOn} />
              <Check name={w.manual} passes={w.manualText} setting={w.alwaysFlagged} />
            </tbody>
          </Table>
        </Card>
        <p className="text-secondary">{w.fieldChecks}</p>
      </SettingsSection>

      <SettingsSection id="approval" title={w.approval}>
        <SwitchCard>
          <RuleSwitch label={w.auto} description={autoText(page, w, lang, f)} on={rules.autoApprove} action={setAutoApprove} />
        </SwitchCard>
      </SettingsSection>

      <SettingsSection id="reviews" title={w.reviews} actions={<EditReviewsDialog rules={rules} />}>
        <Definitions
          rows={[
            [w.firstVisits, <Used key="f" value={rules.reviewFirstVisits ? w.firstN(rules.reviewFirstVisits) : w.off} where={w.firstVisitsWhere} />],
            [w.overdue, <Used key="o" value={w.hours(rules.submitOverdueHours)} where={w.overdueWhere} />],
          ]}
        />
      </SettingsSection>
    </SettingsPage>
  );
}
