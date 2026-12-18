import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody, Heading, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import { CALENDAR_PROVIDERS, type CalendarSyncSettings } from "@tendline/contracts";
import { calendarSyncWords } from "@tendline/i18n";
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
        <Alert color="warning" variant="soft" role="status">
          <AlertContent>
            <AlertTitle>{w.noProvider}</AlertTitle>
            <AlertDescription>{w.noProviderText}</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      <Card>
        <CardBody className="divide-y divide-base-300 py-1">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-4">
            <span className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
              <span className="font-semibold">{w.sync}</span>
              <span className="text-secondary">{settings.enabled ? w.on : w.off}</span>
            </span>
            {can.settings && <EditCalendarSyncDialog settings={settings} choices={choices} />}
          </div>
          <div className="flex flex-col gap-0.5 py-4">
            <span className="font-semibold">{w.providers}</span>
            <span className="text-secondary">{settings.providers.length ? settings.providers.map(providerName).join(", ") : w.providersNone}</span>
          </div>
          <div className="flex flex-col gap-0.5 py-4">
            <span className="font-semibold">{w.connectedCount}</span>
            <span className="text-secondary">{w.people(settings.connected)}</span>
          </div>
        </CardBody>
      </Card>
      <div className="grid gap-6 @container lg:grid-cols-2">
        <Card>
          <CardBody className="gap-3">
            <Heading level={2} size={5}>{w.sample}</Heading>
            <p className="text-sm text-secondary">{w.sampleText}</p>
            <MetadataList layout="stack">
              <MetadataItem label={w.sampleTitle}>{sample.title}</MetadataItem>
              <MetadataItem label={w.sampleWhen}>{when}</MetadataItem>
              <MetadataItem label={w.sampleLink}>
                <span className="font-mono text-sm break-all">{sample.link}</span>
              </MetadataItem>
            </MetadataList>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="gap-3">
            <Heading level={2} size={5}>{w.neverTitle}</Heading>
            <ul className="list-disc ps-5 text-secondary">
              {w.never.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>
    </SettingsPage>
  );
}
