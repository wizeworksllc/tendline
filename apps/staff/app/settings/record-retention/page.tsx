import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { RETENTION_SOON_DAYS, type RetentionRecord } from "@tendline/contracts";
import { Archive, CalendarDays, Lock } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { formatDay } from "@/lib/format";
import { getRetention } from "./data";
import { EditRetentionDialog, HoldDialog, ReleaseHoldDialog } from "./dialogs";

export const metadata: Metadata = { title: "Record retention" };

/** One rule: what it does on the left, its value and nothing else on the right. */
function Rule({ name, text, value }: { name: string; text: string; value: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-4">
      <span className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
        <span className="font-semibold">{name}</span>
        <span className="text-secondary">{text}</span>
      </span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}

/** A list of discharged clients' records. Narrow screens show the dates under the name. */
function Records({ records, held }: { records: RetentionRecord[]; held?: boolean }) {
  return (
    <Card>
      <Table wrapperClassName="@container">
        <thead>
          <tr>
            <th scope="col">Client</th>
            <th scope="col" className="hidden @2xl:table-cell">Discharged</th>
            <th scope="col" className="hidden @2xl:table-cell">Keep until</th>
            {held && <th scope="col" className="hidden @2xl:table-cell">Why held</th>}
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.clientId}>
              <th scope="row" className="font-normal">
                <Link href={`/clients/${r.clientId}`} className="link link-hover font-semibold">{r.name}</Link>
                <span className="block text-secondary @2xl:hidden">Discharged {formatDay(r.discharged)}</span>
                <span className="block text-secondary @2xl:hidden">Keep until {formatDay(r.keepUntil)}</span>
                {held && <span className="block text-secondary @2xl:hidden">{r.hold}</span>}
              </th>
              <td className="hidden whitespace-nowrap @2xl:table-cell">{formatDay(r.discharged)}</td>
              <td className="hidden whitespace-nowrap @2xl:table-cell">{formatDay(r.keepUntil)}</td>
              {held && <td className="hidden max-w-xs text-secondary @2xl:table-cell">{r.hold}</td>}
              <td className="w-px whitespace-nowrap text-end">{held ? <ReleaseHoldDialog record={r} /> : <HoldDialog record={r} />}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

/**
 * Q-14, CLIENT-06: the Owner sets how long a discharged client's records are
 * kept, sees which are past their date, and holds those that must stay longer.
 * Nothing is deleted on its own.
 */
export default async function RecordRetentionPage() {
  const page = await getRetention();
  const { rules } = page;

  return (
    <SettingsPage
      title="Record retention"
      description="How long a discharged client's records are kept. Nothing is deleted on its own: when a record's date passes, you get a notice and decide with your counsel."
    >
      <section aria-labelledby="rules" className="flex flex-col gap-3">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <Heading level={2} size={4} id="rules">Rules</Heading>
          <EditRetentionDialog rules={rules} />
        </div>
        <Card>
          <CardBody className="divide-y divide-base-300 py-1">
            <Rule name="Years after discharge" text="Records are kept this long after the client is discharged. Title 17 asks for 5 years or more." value={`${rules.years} years`} />
            <Rule
              name="Minor's records"
              text="A client discharged as a child keeps their records at least until they reach this age, when that is later."
              value={`Until age ${rules.minorAge}`}
            />
          </CardBody>
        </Card>
        <p className="text-secondary">
          {page.kept === 1 ? "1 discharged client's records are kept." : `${page.kept.toLocaleString()} discharged clients' records are kept.`}
        </p>
      </section>

      <section aria-labelledby="due" className="flex flex-col gap-3">
        <Heading level={2} size={4} id="due">Past their date</Heading>
        {page.due.length ? (
          <>
            <Records records={page.due} />
            <p className="text-secondary">These records may now be disposed of. Hold any that must stay longer, for example for a lawsuit or an audit.</p>
          </>
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<Archive aria-hidden />} title="No records are past their date" description="When a discharged client's records reach their date, they show here and you get a notice." />
            </CardBody>
          </Card>
        )}
      </section>

      <section aria-labelledby="soon" className="flex flex-col gap-3">
        <Heading level={2} size={4} id="soon">Due in the next {RETENTION_SOON_DAYS} days</Heading>
        {page.soon.length ? (
          <Records records={page.soon} />
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<CalendarDays aria-hidden />} title={`No records come due in the next ${RETENTION_SOON_DAYS} days`} />
            </CardBody>
          </Card>
        )}
      </section>

      <section aria-labelledby="held" className="flex flex-col gap-3">
        <Heading level={2} size={4} id="held">On hold</Heading>
        {page.held.length ? (
          <Records records={page.held} held />
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<Lock aria-hidden />} title="No records are on hold" description="A held record stays past its date until you release the hold." />
            </CardBody>
          </Card>
        )}
      </section>
    </SettingsPage>
  );
}
