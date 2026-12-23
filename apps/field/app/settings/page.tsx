import Link from "next/link";
import { Alert, AlertContent, AlertTitle, Badge, Card, Heading, List, ListColGrow, ListRow } from "@wizeworks/silicaui-react";
import type { CalendarConnection, StaffChecklists, StaffDocuments } from "@tendline/contracts";
import { authWords, calendarSyncWords, hoursWords } from "@tendline/i18n";
import { ChevronRight, Smartphone, UserRound, type LucideIcon } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { signedIn } from "@/lib/session";
import { settingsAttention, settingsPages, type SettingsGroupId, type SettingsPageId } from "@/lib/settings-pages";
import { getTitleForm } from "./actions";
import { getMyCalendar } from "./calendar/data";
import { getMyHours } from "./hours/data";
import { SignOutButton } from "./sign-out-button";

export async function generateMetadata() {
  return { title: (await getWords()).t.settings.title };
}

/** Each group's icon, beside its name. */
const ICONS: Record<SettingsGroupId, LucideIcon> = { you: UserRound, app: Smartphone };

/**
 * D-91, D-132 (the settings standard): the Settings home. The person's own
 * pages, the menu on their name, with what each is set to now. "Needs a look"
 * first when their steps or documents need them. The groups are cards, two
 * columns from 64rem of page. The way out is last.
 */
export default async function SettingsPage() {
  const [me, calendar, hours, titleForm, documents, checklists, { lang, t, terms }] = await Promise.all([
    signedIn(),
    getMyCalendar(),
    getMyHours(),
    getTitleForm(),
    read<StaffDocuments>("/me/documents"),
    read<StaffChecklists>("/me/checklists"),
    getWords(),
  ]);
  const w = t.settings;
  const cal = calendarSyncWords(lang).mine;
  // CAL-02: a badge only when the calendar is not simply connected.
  const calendarBadge = (c: CalendarConnection) => (c.paused ? { badge: cal.pausedBadge } : c.state !== "connected" ? { badge: terms.calendarState[c.state] } : {});
  const now: Record<SettingsPageId, { text: string; badge?: string }> = {
    profile: { text: me.title || me.roles.map((r) => terms.staffRole[r]).join(", ") },
    hours: { text: hoursWords(lang).staff.meLine(hours.windows.length) },
    language: { text: `${terms.language[lang]}, ${t.me.titleForms[titleForm]}` },
    security: { text: t.me.twoStepOn },
    calendar: calendar?.connection ? { text: calendar.connection.account, ...calendarBadge(calendar.connection) } : { text: cal.notConnected },
  };
  const pages = settingsPages(lang, t, Boolean(calendar));
  const groups = [...new Set(pages.map((p) => p.group))];
  const attention = settingsAttention(documents.items, checklists);
  const label = { steps: t.people.checklists.mineTitle, expired: t.people.documents.mineTitle, expiring: t.people.documents.mineTitle };
  const text = { steps: w.stepsLeft, expired: w.docsExpired, expiring: w.docsExpiring };

  return (
    <>
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>

        {attention.length > 0 && (
          <Alert color="warning" variant="soft">
            <AlertContent>
              <AlertTitle>{w.attention}</AlertTitle>
              <ul className="flex flex-col gap-1">
                {attention.map((x) => (
                  <li key={x.key} className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="font-semibold">{label[x.key]}</span>
                    <span className="min-w-0 flex-1 basis-64">{text[x.key](x.count)}</span>
                    <Link href={x.href} className="link inline-flex min-h-11 items-center font-semibold sm:min-h-0">{w.openProfile}</Link>
                  </li>
                ))}
              </ul>
            </AlertContent>
          </Alert>
        )}

        <nav aria-label={w.pages} className="@container">
          <div className="grid grid-cols-1 items-start gap-4 @5xl:grid-cols-2 @5xl:gap-page">
            {groups.map((g) => {
              const Icon = ICONS[g];
              return (
                <section key={g} aria-labelledby={`group-${g}`}>
                  <Card>
                    <div className="flex items-center gap-2.5 px-5 pt-3.5 pb-2.5">
                      <Icon aria-hidden className="size-5 shrink-0 text-primary" />
                      <Heading level={2} size={6} id={`group-${g}`} className="flex-1">{w.groups[g]}</Heading>
                    </div>
                    <List className="rounded-none border-t border-base-200 [&>li+li]:border-t [&>li+li]:border-base-200">
                      {pages
                        .filter((p) => p.group === g)
                        .map((p) => (
                          <ListRow key={p.id} className="row-link-host min-h-14 items-center gap-3 px-5 py-2.5 hover:bg-base-200/50">
                            <ListColGrow className="flex min-w-0 flex-col gap-0.5">
                              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <Link href={p.href} className="row-link font-semibold text-base-content no-underline">{p.label}</Link>
                                {now[p.id].badge && <Badge color="warning" variant="soft" size="sm">{now[p.id].badge}</Badge>}
                              </span>
                              <span className="truncate text-sm text-secondary">{now[p.id].text}</span>
                            </ListColGrow>
                            <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                          </ListRow>
                        ))}
                    </List>
                  </Card>
                </section>
              );
            })}
          </div>
        </nav>

        <SignOutButton label={authWords(lang).signOut} />
      </main>
    </>
  );
}
