import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CALENDAR_NOTICES, type MyCalendar } from "@tendline/contracts";
import { CalendarConnection } from "@tendline/ui/calendar-connection";
import { SettingsPage } from "@/components/settings/settings-page";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { readerZone } from "@/lib/zone";
import { connectCalendar, disconnectCalendar, retryCalendar } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.calendar.label };
}

/**
 * CAL-02 (D-86): the reader's own calendar. Not there while the agency's
 * calendar_sync switch is off (the API answers 404).
 */
export default async function MyCalendarPage({ searchParams }: { searchParams: Promise<{ calendar?: string }> }) {
  const res = await api("/me/calendar");
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /me/calendar failed with ${res.status}`);
  const [page, { lang, t, f }, user, zone, { calendar }] = await Promise.all([res.json() as Promise<MyCalendar>, getWords(), currentUser(), readerZone(), searchParams]);
  const nav = t.shared.settingsNav.pages.calendar;
  const notice = CALENDAR_NOTICES.find((n) => n === calendar) ?? null;
  const synced = page.connection?.syncedAt;
  return (
    <SettingsPage title={nav.label} description={nav.summary}>
      <CalendarConnection
        lang={lang}
        page={page}
        person={Boolean(user?.id && !user.support)}
        notice={notice}
        syncedAt={synced ? f.stamp(synced, zone ?? undefined) : null}
        connect={connectCalendar}
        disconnect={disconnectCalendar}
        retry={retryCalendar}
      />
    </SettingsPage>
  );
}
