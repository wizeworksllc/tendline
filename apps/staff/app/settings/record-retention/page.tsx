import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { RETENTION_SOON_DAYS, type RetentionRecord } from "@tendline/contracts";
import { Archive, CalendarDays, Lock } from "@tendline/ui/icons";
import { Definitions } from "@/components/definitions";
import { SettingsSection, Used } from "@/components/settings/section";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { getRetention } from "./data";
import { EditRetentionDialog, HoldDialog, ReleaseHoldDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["record-retention"].label };
}

/** A list of discharged clients' records. Narrow screens show the dates under the name. */
async function Records({ records, held }: { records: RetentionRecord[]; held?: boolean }) {
  const { t, f } = await getWords();
  const w = t.settings.retention;
  return (
    <Card>
      <Table size="sm" stack="xl">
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
                <Link href={`/individuals/${r.clientId}`} className="link link-hover font-semibold row-link">{r.name}</Link>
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
      <SettingsSection id="rules" title={t.settings.rules} actions={<EditRetentionDialog rules={rules} />}>
        <Definitions
          rows={[
            [w.years, <Used key="y" value={w.yearsValue(rules.years)} where={w.yearsWhere} />],
            [w.minor, <Used key="m" value={w.minorValue(rules.minorAge)} where={w.minorWhere} />],
          ]}
        />
        <p className="max-w-prose text-secondary">{w.minorText} {w.kept(page.kept, f.number(page.kept))}</p>
      </SettingsSection>

      <SettingsSection id="due" title={w.due}>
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
      </SettingsSection>

      <SettingsSection id="soon" title={w.soon(RETENTION_SOON_DAYS)}>
        {page.soon.length ? (
          <Records records={page.soon} />
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<CalendarDays aria-hidden />} title={w.noSoon(RETENTION_SOON_DAYS)} />
            </CardBody>
          </Card>
        )}
      </SettingsSection>

      <SettingsSection id="held" title={w.held}>
        {page.held.length ? (
          <Records records={page.held} held />
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<Lock aria-hidden />} title={w.noHeld} description={w.noHeldText} />
            </CardBody>
          </Card>
        )}
      </SettingsSection>
    </SettingsPage>
  );
}
