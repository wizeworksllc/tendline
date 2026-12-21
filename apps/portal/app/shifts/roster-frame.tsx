import { LOCALES, type Lang, type PortalWords } from "@tendline/i18n";
import type { PortalRoster } from "@tendline/contracts";
import { AgencyMark } from "@tendline/ui/agency-mark";
import { LanguageLink, READING, TopBar } from "@/components/top-bar";
import { getBranding } from "@/lib/api";
import { clock } from "@/lib/format";
import { PAGE } from "@/lib/page";
import { placeHref, type Place } from "./place";
import { ShiftsBar } from "./shifts-bar";

/**
 * PORTAL-04: what every roster view shares. Shifts is a place in the house manager's navigation, so the top bar has
 * the agency's mark and the other language, not a way back. Under the line about the roster, on the Week and on
 * today's Day, a muted line says who is on shift now; then the bar with the period, the view switch and "Add shift".
 */
export async function RosterFrame({
  place,
  roster,
  period,
  onNow,
  lang,
  t,
  children,
}: {
  place: Place;
  roster: PortalRoster;
  period: string;
  onNow: boolean;
  lang: Lang;
  t: PortalWords;
  children: React.ReactNode;
}) {
  const branding = await getBranding();
  const until = (x: { day: string; time: string }) => t.until(x.day === roster.today ? clock(x.time, lang) : `${clock(x.time, lang)} (${t.nextDay})`);
  const who = new Intl.ListFormat(LOCALES[lang]).format(roster.onNow.map((p) => `${p.name} ${until(p.until)}`));
  return (
    <>
      <TopBar
        mark={branding ? <AgencyMark branding={branding} size="sm" /> : undefined}
        title={t.rosterTitle}
        language={<LanguageLink to={lang === "en" ? "es" : "en"} label={t.otherLanguage} back={placeHref(place, roster.today)} />}
        className={READING}
      />
      <main className={`${PAGE} ${READING} flex flex-col gap-4 md:gap-5`}>
        <div className="flex flex-col gap-1">
          <p className="max-w-prose text-sm text-secondary md:text-base">{t.rosterNote}</p>
          {onNow && <p className="max-w-prose text-sm text-secondary md:text-base">{roster.onNow.length === 0 ? t.noOneOnShift : t.onNowLine(who)}</p>}
        </div>
        <ShiftsBar place={place} roster={roster} period={period} lang={lang} t={t} />
        {children}
      </main>
    </>
  );
}
