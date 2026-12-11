import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, Table } from "@wizeworks/silicaui-react";
import type { VerificationPage } from "@tendline/contracts";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { SettingsPage } from "@/components/settings/settings-page";
import { setAutoApprove } from "./actions";
import { getVerification } from "./data";
import { EditChecksDialog, EditFirstVisitsDialog, EditNoteDeadlineDialog } from "./dialogs";

export const metadata: Metadata = { title: "Visit verification" };

const monthName = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });

/** APPR-01: last month's share, so the switch shows what it does. */
function autoText({ lastMonth }: VerificationPage): string {
  const base = "A visit that passes every check is approved without a supervisor. Off, a supervisor approves every visit.";
  if (!lastMonth.approved) return `${base} No visits were approved in ${monthName(lastMonth.month)}.`;
  const share = Math.round((lastMonth.automatic / lastMonth.approved) * 100);
  return `${base} In ${monthName(lastMonth.month)}, ${share}% of approved visits (${lastMonth.automatic.toLocaleString()} of ${lastMonth.approved.toLocaleString()}) were approved automatically.`;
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
  const page = await getVerification();
  const { rules } = page;

  return (
    <SettingsPage
      title="Visit verification"
      description="When a visit passes on its own and when a supervisor has to look. Tighter limits mean more reviews."
    >
      <section aria-labelledby="checks" className="flex flex-col gap-3">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <h2 id="checks">Checks</h2>
          <EditChecksDialog rules={rules} />
        </div>
        <Card>
          <Table wrapperClassName="@container">
            <thead>
              <tr>
                <th scope="col">Check</th>
                <th scope="col" className="hidden @2xl:table-cell">Passes when</th>
                <th scope="col" className="text-right">Limit</th>
              </tr>
            </thead>
            <tbody>
              <Check name="Location" passes="Check-in is within this distance of the client's address" setting={`${rules.checkInRadiusMeters} m`} />
              <Check name="GPS accuracy" passes="The phone reports its position to within this distance" setting={`${rules.gpsAccuracyMeters} m`} />
              <Check name="Schedule" passes="Check-in is this close to the scheduled time" setting={`± ${rules.scheduleWindowMinutes} min`} />
              <Check name="Clock" passes="The phone's clock is this close to the server's" setting={`${rules.clockSkewMinutes} min`} />
              <Check
                name="Mileage"
                passes="Edited miles stay this close to the worked-out miles"
                setting={<Link href="/settings/mileage" className="link link-primary">{rules.mileageFlagPercent}%</Link>}
              />
              <Check name="Card" passes="The scanned card is active and belongs to the client" setting="Always on" />
              <Check name="Manual check-in" passes="A check-in without a card scan needs a reason, and is always flagged" setting="Always flagged" />
            </tbody>
          </Table>
        </Card>
        <p className="text-secondary">The field app checks each visit at check-in and check-out, and again when it syncs after being offline.</p>
      </section>

      <section aria-labelledby="approval" className="flex flex-col gap-3">
        <h2 id="approval">Approval</h2>
        <Card>
          <CardBody className="divide-y divide-base-300 py-1">
            <div className="py-4">
              <RuleSwitch label="Approve automatically when every check passes" description={autoText(page)} on={rules.autoApprove} action={setAutoApprove} />
            </div>
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-4">
              <span className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
                <span className="font-semibold">Review a client's first visits</span>
                <span className="text-secondary">
                  A supervisor checks a new client's first visits even when every check passes.
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span className="font-semibold">{rules.reviewFirstVisits ? `First ${rules.reviewFirstVisits}` : "Off"}</span>
                <EditFirstVisitsDialog rules={rules} />
              </span>
            </div>
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-4">
              <span className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
                <span className="font-semibold">When a note is overdue</span>
                <span className="text-secondary">
                  A note not signed this long after check-out shows on the supervisor's Today page.
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span className="font-semibold">{rules.noteOverdueHours} hours</span>
                <EditNoteDeadlineDialog rules={rules} />
              </span>
            </div>
          </CardBody>
        </Card>
      </section>
    </SettingsPage>
  );
}
