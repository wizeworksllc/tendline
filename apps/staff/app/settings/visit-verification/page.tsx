import type { Metadata } from "next";
import { Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import type { VerificationPage } from "@tendline/contracts";
import { LOCALES, type Lang, type StaffFormat, type StaffWords } from "@tendline/i18n";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { setAutoApprove } from "./actions";
import { getVerification } from "./data";
import { EditChecksDialog, EditFirstVisitsDialog, EditNoteDeadlineDialog } from "./dialogs";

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
      <section aria-labelledby="checks" className="flex flex-col gap-3">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <Heading level={2} size={5} id="checks">{w.checks}</Heading>
          <EditChecksDialog rules={rules} />
        </div>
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
      </section>

      <section aria-labelledby="approval" className="flex flex-col gap-3">
        <Heading level={2} size={5} id="approval">{w.approval}</Heading>
        <Card>
          <CardBody className="divide-y divide-base-300 py-1">
            <div className="py-4">
              <RuleSwitch label={w.auto} description={autoText(page, w, lang, f)} on={rules.autoApprove} action={setAutoApprove} />
            </div>
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-4">
              <span className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
                <span className="font-semibold">{w.firstVisits}</span>
                <span className="text-secondary">{w.firstVisitsText}</span>
              </span>
              <span className="flex items-center gap-3">
                <span className="font-semibold">{rules.reviewFirstVisits ? w.firstN(rules.reviewFirstVisits) : w.off}</span>
                <EditFirstVisitsDialog rules={rules} />
              </span>
            </div>
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-4">
              <span className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
                <span className="font-semibold">{w.overdue}</span>
                <span className="text-secondary">{w.overdueText}</span>
              </span>
              <span className="flex items-center gap-3">
                <span className="font-semibold">{w.hours(rules.submitOverdueHours)}</span>
                <EditNoteDeadlineDialog rules={rules} />
              </span>
            </div>
          </CardBody>
        </Card>
      </section>
    </SettingsPage>
  );
}
