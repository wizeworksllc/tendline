import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { LOCALES } from "@tendline/i18n";
import { AgencyMark } from "@tendline/ui/agency-mark";
import { ChevronLeft, ChevronRight, Plus } from "@tendline/ui/icons";
import { LanguageLink, READING, TopBar } from "@/components/top-bar";
import { getBranding } from "@/lib/api";
import { clock, label, weekday } from "@/lib/format";
import { words } from "@/lib/lang";
import { PAGE } from "@/lib/page";
import { signedIn } from "@/lib/session";
import { dayParam, rosterFor } from "./roster";
import { shiftName, shiftWhen } from "./shift-text";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.rosterTitle };
}

const shift = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** PORTAL-04: the house manager's shift roster, Monday to Sunday, a place in their navigation. Anyone else gets Not found. */
export default async function ShiftsPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const me = await signedIn();
  const roster = await rosterFor(dayParam((await searchParams).from));
  const [{ lang, t }, branding] = await Promise.all([words(me), getBranding()]);
  const several = roster.facilities.length > 1;
  const placeOf = (id: string) => roster.facilities.find((f) => f.id === id)?.name ?? "";
  // A new shift starts on today when today is in this week, else on its Monday.
  const firstDay = roster.days.includes(roster.today) ? roster.today : roster.from;
  const until = (x: { day: string; time: string }) => t.until(x.day === roster.today ? clock(x.time, lang) : `${clock(x.time, lang)} (${t.nextDay})`);
  const onNow = new Intl.ListFormat(LOCALES[lang]).format(roster.onNow.map((p) => `${p.name} ${until(p.until)}`));
  return (
    <>
      <TopBar
        mark={branding ? <AgencyMark branding={branding} size="sm" /> : undefined}
        title={t.rosterTitle}
        language={<LanguageLink to={lang === "en" ? "es" : "en"} label={t.otherLanguage} back={`/shifts?from=${roster.from}`} />}
        className={READING}
      />
      <main className={`${PAGE} ${READING} flex flex-col gap-4 md:gap-5`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{t.rosterNote}</p>

        {/* From 768 px the week steps, who is on now and Add share one row; on a phone they stack and Add is full width. */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-4">
          <div className="flex shrink-0 items-center gap-2">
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
          <p className="min-w-0 text-sm text-secondary md:flex-1">{roster.onNow.length === 0 ? t.noOneOnShift : t.onNowLine(onNow)}</p>
          <Link href={`/shifts/new?from=${roster.from}&day=${firstDay}`} className="btn btn-primary w-full md:w-auto">
            <Plus aria-hidden className="size-5" />
            {t.addShift}
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {roster.days.map((day) => {
            const shifts = roster.shifts.filter((s) => s.start.day === day);
            const isToday = day === roster.today;
            return (
              <Card key={day} className={isToday ? "border-primary" : undefined}>
                <CardBody className="gap-2">
                  <div className="flex items-center gap-2">
                    <Heading level={2} size={6}>{label(weekday(day, lang), lang)}</Heading>
                    {isToday && (
                      <Badge color="primary" variant="soft" size="sm">
                        {t.today}
                      </Badge>
                    )}
                  </div>
                  {shifts.length === 0 ? (
                    <p className="text-sm text-secondary">{t.noShifts}</p>
                  ) : (
                    <ul className="flex flex-col">
                      {shifts.map((s) => {
                        const when = shiftWhen(s, lang, t);
                        return (
                          <li key={s.id} className="border-t border-base-300 first:border-t-0">
                            {/* D-64: the row opens the shift, where it can be changed or removed. */}
                            <div className="row-link-host -mx-2 flex min-h-14 items-center gap-3 rounded-field px-2 py-2">
                              <span className="flex min-w-0 flex-1 flex-col">
                                <Link
                                  href={`/shifts/${s.id}?from=${roster.from}`}
                                  aria-label={several ? `${shiftName(s, lang, t)}, ${placeOf(s.facilityId)}` : shiftName(s, lang, t)}
                                  className="row-link font-semibold text-base-content no-underline"
                                >
                                  {s.name}
                                </Link>
                                <span className="text-sm text-secondary">
                                  {when.from} – {when.to}
                                  {several && ` · ${placeOf(s.facilityId)}`}
                                </span>
                              </span>
                              <ChevronRight aria-hidden className="size-4.5 shrink-0" />
                            </div>
                          </li>
                        );
                      })}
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
