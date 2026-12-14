import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { RETENTION_SOON_DAYS, type RetentionRecord } from "@tendline/contracts";
import { Archive, CalendarDays, Lock } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { getRetention } from "./data";
import { EditRetentionDialog, HoldDialog, ReleaseHoldDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["record-retention"].label };
}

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
async function Records({ records, held }: { records: RetentionRecord[]; held?: boolean }) {
  const { t, f } = await getWords();
  const w = t.settings.retention;
  return (
    <Card>
      <Table size="sm" wrapperClassName="@container">
        <thead>
          <tr>
            <th scope="col">{w.client}</th>
            <th scope="col" className="hidden @2xl:table-cell">{w.discharged}</th>
            <th scope="col" className="hidden @2xl:table-cell">{w.keepUntil}</th>
            {held && <th scope="col" className="hidden @2xl:table-cell">{w.whyHeld}</th>}
            <th scope="col"><span className="sr-only">{t.settings.actions}</span></th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.clientId} className="row-link-host">
              <th scope="row" className="font-normal">
                <Link href={`/clients/${r.clientId}`} className="link link-hover font-semibold row-link">{r.name}</Link>
                <span className="block text-secondary @2xl:hidden">{w.dischargedOn(f.date(r.discharged))}</span>
                <span className="block text-secondary @2xl:hidden">{w.keepUntilDay(f.date(r.keepUntil))}</span>
                {held && <span className="block text-secondary @2xl:hidden">{r.hold}</span>}
              </th>
              <td className="hidden whitespace-nowrap @2xl:table-cell">{f.date(r.discharged)}</td>
              <td className="hidden whitespace-nowrap @2xl:table-cell">{f.date(r.keepUntil)}</td>
              {held && <td className="hidden max-w-xs text-secondary @2xl:table-cell">{r.hold}</td>}
              <td className="w-px whitespace-nowrap text-end"><span className="row-link-over inline-block">{held ? <ReleaseHoldDialog record={r} /> : <HoldDialog record={r} />}</span></td>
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
  const [page, { t, f }] = await Promise.all([getRetention(), getWords()]);
  const { rules } = page;
  const w = t.settings.retention;

  return (
    <SettingsPage title={t.shared.settingsNav.pages["record-retention"].label} description={w.lede}>
      <section aria-labelledby="rules" className="flex flex-col gap-3">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <Heading level={2} size={4} id="rules">{t.settings.rules}</Heading>
          <EditRetentionDialog rules={rules} />
        </div>
        <Card>
          <CardBody className="divide-y divide-base-300 py-1">
            <Rule name={w.years} text={w.yearsText} value={w.yearsValue(rules.years)} />
            <Rule name={w.minor} text={w.minorText} value={w.minorValue(rules.minorAge)} />
          </CardBody>
        </Card>
        <p className="text-secondary">{w.kept(page.kept, f.number(page.kept))}</p>
      </section>

      <section aria-labelledby="due" className="flex flex-col gap-3">
        <Heading level={2} size={4} id="due">{w.due}</Heading>
        {page.due.length ? (
          <>
            <Records records={page.due} />
            <p className="text-secondary">{w.dueText}</p>
          </>
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<Archive aria-hidden />} title={w.noDue} description={w.noDueText} />
            </CardBody>
          </Card>
        )}
      </section>

      <section aria-labelledby="soon" className="flex flex-col gap-3">
        <Heading level={2} size={4} id="soon">{w.soon(RETENTION_SOON_DAYS)}</Heading>
        {page.soon.length ? (
          <Records records={page.soon} />
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<CalendarDays aria-hidden />} title={w.noSoon(RETENTION_SOON_DAYS)} />
            </CardBody>
          </Card>
        )}
      </section>

      <section aria-labelledby="held" className="flex flex-col gap-3">
        <Heading level={2} size={4} id="held">{w.held}</Heading>
        {page.held.length ? (
          <Records records={page.held} held />
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<Lock aria-hidden />} title={w.noHeld} description={w.noHeldText} />
            </CardBody>
          </Card>
        )}
      </section>
    </SettingsPage>
  );
}
