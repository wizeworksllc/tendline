import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { PortalRoster } from "@tendline/contracts";
import { AgencyMark } from "@tendline/ui/agency-mark";
import { ChevronLeft, ChevronRight, Plus } from "@tendline/ui/icons";
import { LanguageLink, READING, TopBar } from "@/components/top-bar";
import { api, getBranding } from "@/lib/api";
import { clock, label, weekday } from "@/lib/format";
import { words } from "@/lib/lang";
import { PAGE } from "@/lib/page";
import { signedIn } from "@/lib/session";
import { removeShift } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.rosterTitle };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const shift = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** PORTAL-04: the house manager's shift roster, a week at a time, a place in their navigation. Anyone else gets Not found. */
export default async function ShiftsPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const me = await signedIn();
  const { from } = await searchParams;
  const res = await api(`/portal/shifts${from && DAY.test(from) ? `?from=${from}` : ""}`);
  if (res.status === 403 || res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /portal/shifts failed with ${res.status}`);
  const roster = (await res.json()) as PortalRoster;
  const [{ lang, t }, branding] = await Promise.all([words(me), getBranding()]);
  const time = (x: { day: string; time: string }, day: string) => (x.day === day ? clock(x.time, lang) : `${clock(x.time, lang)} (${t.nextDay})`);
  const several = roster.facilities.length > 1;
  const placeOf = (id: string) => roster.facilities.find((f) => f.id === id)?.name ?? "";
  return (
    <>
      <TopBar
        mark={branding ? <AgencyMark branding={branding} size="sm" /> : undefined}
        title={t.rosterTitle}
        language={<LanguageLink to={lang === "en" ? "es" : "en"} label={t.otherLanguage} back="/shifts" />}
        className={READING}
      />
      <main className={`${PAGE} ${READING} flex flex-col gap-4 md:gap-5`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{t.rosterNote}</p>

        <Card>
          <CardBody className="gap-2">
            <Heading level={2} size={6}>{t.onNow}</Heading>
            {roster.onNow.length === 0 ? (
              <p className="text-sm text-secondary">{t.noOneOnShift}</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {roster.onNow.map((p) => (
                  <li key={p.name} className="flex flex-wrap justify-between gap-x-3">
                    <span className="font-semibold">{p.name}</span>
                    <span className="text-secondary">{t.until(time(p.until, roster.today))}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {/* Week steps and Add sit on one row from 768 px; on a phone Add is full width under them. */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2">
            <Link href={`/shifts?from=${shift(roster.from, -7)}`} className="btn btn-square" aria-label={t.earlierWeek}>
              <ChevronLeft aria-hidden className="size-5" />
            </Link>
            <span className="font-semibold">
              {label(weekday(roster.days[0]!, lang), lang)} – {weekday(roster.days[6]!, lang)}
            </span>
            <Link href={`/shifts?from=${shift(roster.from, 7)}`} className="btn btn-square" aria-label={t.laterWeek}>
              <ChevronRight aria-hidden className="size-5" />
            </Link>
          </div>
          <Link href={`/shifts/new?day=${roster.from < roster.today ? roster.today : roster.from}`} className="btn btn-primary w-full md:w-auto">
            <Plus aria-hidden className="size-5" />
            {t.addShift}
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {roster.days.map((day) => {
            const today = roster.shifts.filter((s) => s.start.day === day);
            return (
              <Card key={day} className={day === roster.today ? "border-primary" : undefined}>
                <CardBody className="gap-2">
                  <Heading level={2} size={6}>{label(weekday(day, lang), lang)}</Heading>
                  {today.length === 0 ? (
                    <p className="text-sm text-secondary">{t.noShifts}</p>
                  ) : (
                    <ul className="flex flex-col">
                      {today.map((s) => (
                        <li key={s.id} className="flex items-center justify-between gap-3 border-t border-base-300 py-2 first:border-t-0">
                          <span className="flex min-w-0 flex-col">
                            <span className="font-semibold">{s.name}</span>
                            <span className="text-sm text-secondary">
                              {clock(s.start.time, lang)} – {time(s.end, day)}
                              {several && ` · ${placeOf(s.facilityId)}`}
                            </span>
                          </span>
                          <form action={removeShift.bind(null, s.id, roster.from)}>
                            <Button type="submit" size="sm">{t.removeShift}</Button>
                          </form>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardBody>
              </Card>
            );
          })}
        </div>
      </main>
    </>
  );
}
