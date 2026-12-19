import Link from "next/link";
import { Avatar, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { authWords, calendarSyncWords, hoursWords } from "@tendline/i18n";
import { initials } from "@tendline/ui";
import { CalendarCheck, ChevronRight, Clock, IdCard, Languages, ShieldCheck, type LucideIcon } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { getMyCalendar } from "./calendar/data";
import { SignOutButton } from "./sign-out-button";

export async function generateMetadata() {
  return { title: (await getWords()).t.settings.title };
}

/**
 * D-91: the person and how the app works for them. Their work has places of its
 * own in the sidebar, so only settings are here. Each page is one card: one
 * column on a phone, two from 640 px of page, three from 1024 px. The way out is last.
 */
export default async function SettingsPage() {
  const [me, calendar, { lang, t, terms }] = await Promise.all([signedIn(), getMyCalendar(), getWords()]);
  const w = t.settings;
  const pages: { href: string; icon: LucideIcon; title: string; text: string }[] = [
    { href: "/settings/profile", icon: IdCard, title: w.profile, text: w.profileText },
    // SCHED-03: the hours the office books visits inside.
    { href: "/settings/hours", icon: Clock, title: hoursWords(lang).staff.mine, text: w.hoursText },
    { href: "/settings/language", icon: Languages, title: w.language, text: w.languageText },
    { href: "/settings/security", icon: ShieldCheck, title: w.security, text: w.securityText },
    // CAL-02 (D-86): only while the agency offers it.
    ...(calendar ? [{ href: "/settings/calendar", icon: CalendarCheck, title: calendarSyncWords(lang).mine.title, text: w.calendarText }] : []),
  ];
  return (
    <>
      <AppBar title={w.title} />
      <main className={`${PAGE} @container flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>
        <Card>
          <CardBody className="flex-row items-center gap-3">
            <Avatar color="primary" size="lg" aria-hidden>{initials(null, me.name)}</Avatar>
            <div className="flex min-w-0 flex-col">
              <Heading level={2} size={5} className="truncate" title={me.name}>{me.name}</Heading>
              <span className="truncate text-sm text-secondary">{me.title || me.roles.map((r) => terms.staffRole[r]).join(", ")}</span>
              <span className="truncate text-sm text-secondary" title={me.email}>{me.email}</span>
            </div>
          </CardBody>
        </Card>
        <nav aria-label={w.pages}>
          <ul className="grid grid-cols-1 gap-3 @2xl:grid-cols-2 @2xl:gap-4 @5xl:grid-cols-3">
            {pages.map(({ href, icon: Icon, title, text }) => (
              <li key={href}>
                <Card className="row-link-host h-full">
                  <CardBody className="flex-row items-start gap-3">
                    <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <Link href={href} className="row-link font-semibold text-base-content no-underline">{title}</Link>
                      <span className="text-sm text-secondary">{text}</span>
                    </span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 self-center text-secondary" />
                  </CardBody>
                </Card>
              </li>
            ))}
          </ul>
        </nav>
        <SignOutButton label={authWords(lang).signOut} />
      </main>
    </>
  );
}
