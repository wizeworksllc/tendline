import { notFound } from "next/navigation";
import { CALENDAR_NOTICES } from "@tendline/contracts";
import { calendarSyncWords } from "@tendline/i18n";
import { CalendarConnection } from "@tendline/ui/calendar-connection";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { readerZone } from "@/lib/zone";
import { signedIn } from "@/lib/session";
import { connectCalendar, disconnectCalendar, retryCalendar } from "./actions";
import { getMyCalendar } from "./data";

export async function generateMetadata() {
  const { lang } = await getWords();
  return { title: calendarSyncWords(lang).mine.title };
}

/** The day ("2026-12-18") and clock ("14:30") of an instant on the reader's clock. */
function onClock(iso: string, timeZone: string | undefined): { day: string; time: string } {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString("en-CA", { timeZone }),
    time: new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(d),
  };
}

/**
 * CAL-02 (D-86): the person's own calendar, opened from Settings. Not there while
 * the agency's calendar_sync switch is off. One column at every width, as on the
 * other settings pages; the connection's facts stack on a phone and sit three across from 640 px.
 */
export default async function MyCalendarPage({ searchParams }: { searchParams: Promise<{ calendar?: string }> }) {
  const [page, me, { lang, t, f }, zone, { calendar }] = await Promise.all([getMyCalendar(), signedIn(), getWords(), readerZone(), searchParams]);
  if (!page) notFound();
  const synced = page.connection?.syncedAt ? onClock(page.connection.syncedAt, zone ?? undefined) : null;
  return (
    <>
      <AppBar start={<BackLink href="/settings" label={t.settings.back} />} title={calendarSyncWords(lang).mine.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        <CalendarConnection
          lang={lang}
          page={page}
          person={Boolean(me.id)}
          notice={CALENDAR_NOTICES.find((n) => n === calendar) ?? null}
          syncedAt={synced ? `${f.shortDay(synced.day)}, ${f.clock(synced.time)}` : null}
          connect={connectCalendar}
          disconnect={disconnectCalendar}
          retry={retryCalendar}
        />
      </main>
    </>
  );
}
