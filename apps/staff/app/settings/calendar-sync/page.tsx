import { PageNote } from "@tendline/ui/page-note";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertContent, AlertDescription, AlertTitle, Card, CardBody, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import { CALENDAR_PROVIDERS, type CalendarSyncSettings } from "@tendline/contracts";
import { calendarSyncWords } from "@tendline/i18n";
import { Definitions, Muted } from "@/components/definitions";
import { SettingsSection } from "@/components/settings/section";
import { SettingsPage } from "@/components/settings/settings-page";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { EditCalendarSyncDialog } from "./dialogs";

/** "14:30" on the agency's clock, for the end of the sample event. */
const wallClock = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(new Date(iso));

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["calendar-sync"].label };
}

/**
 * CAL-01 (D-86): whether staff may put their own work in their own calendar,
 * with which providers, and exactly what an event carries. Not there while the
 * operator has the agency's calendar_sync switch off (the API answers 404).
 */
export default async function CalendarSyncSettingsPage() {
  const res = await api("/settings/calendar-sync");
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /settings/calendar-sync failed with ${res.status}`);
  const [settings, { lang, t, terms, f }, can] = await Promise.all([res.json() as Promise<CalendarSyncSettings>, getWords(), rights()]);
  const w = calendarSyncWords(lang).agency;
  const nav = t.shared.settingsNav.pages["calendar-sync"];
  // The test calendar is offered only where this server runs the test driver.
  const choices = CALENDAR_PROVIDERS.filter((p) => p !== "test" || settings.available.includes(p));
  const providerName = (p: (typeof CALENDAR_PROVIDERS)[number]) => (settings.available.includes(p) ? terms.calendarProvider[p] : `${terms.calendarProvider[p]} (${w.notOnServer})`);
  const sample = settings.sample;
  const when = sample.allDay ? f.date(sample.start) : `${f.stamp(sample.start, sample.timeZone)} – ${f.clock(wallClock(sample.end, sample.timeZone))}`;
  return (
    <SettingsPage title={nav.label} description={w.lede}>
      {settings.available.length === 0 && (
        <PageNote color="warning" role="status">
          <AlertContent>
            <AlertTitle>{w.noProvider}</AlertTitle>
            <AlertDescription>{w.noProviderText}</AlertDescription>
          </AlertContent>
        </PageNote>
      )}
      <SettingsSection id="staff-calendars" title={w.staff} actions={can.settings ? <EditCalendarSyncDialog settings={settings} choices={choices} /> : undefined}>
        <Definitions
          rows={[
            [w.allow, settings.enabled ? t.settings.on : <Muted key="e">{t.settings.off}</Muted>],
            [w.providers, settings.providers.length ? settings.providers.map(providerName).join(", ") : <Muted key="p">{w.providersNone}</Muted>],
            [w.connectedCount, w.people(settings.connected)],
          ]}
        />
      </SettingsSection>
      <div className="grid gap-page @container lg:grid-cols-2">
        <SettingsSection id="sample" title={w.sample} lede={w.sampleText}>
          <Card>
            <CardBody>
              <MetadataList layout="stack">
                <MetadataItem label={w.sampleTitle}>{sample.title}</MetadataItem>
                <MetadataItem label={w.sampleWhen}>{when}</MetadataItem>
                <MetadataItem label={w.sampleLink}>
                  <span className="font-mono text-sm break-all">{sample.link}</span>
                </MetadataItem>
              </MetadataList>
            </CardBody>
          </Card>
        </SettingsSection>
        <SettingsSection id="never" title={w.neverTitle}>
          <Card>
            <CardBody>
              <ul className="list-disc ps-5 text-secondary">
                {w.never.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </CardBody>
          </Card>
        </SettingsSection>
      </div>
    </SettingsPage>
  );
}
