import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar, Badge, Progress, Skeleton } from "@wizeworks/silicaui-react";
import type { Branding, PortalHome, PortalHouseTraining, PortalOnShift } from "@tendline/contracts";
import { localize, type Lang, type PortalWords } from "@tendline/i18n";
import { AgencyMark } from "@tendline/ui/agency-mark";
import { CalendarDays, Clock, FileText, GraduationCap, Phone, PhoneCall, Repeat, Users } from "@tendline/ui/icons";
import { HomePanel, HomePanelLoading, HomePanels, HomeRow, HomeRows, HomeTodo, PANEL_ROWS, PanelEmpty, PanelLink, TODO_ICON, TodoLink, type TodoItem } from "@/components/home-parts";
import { LanguageLink, PAGE, READING, TopBar } from "@/components/top-bar";
import { apiJson, getBranding } from "@/lib/api";
import { clock, dayTile, label, longDay, telHref, weekday } from "@/lib/format";
import { TODO_ALL, homeJobs, homesLine, joinNames, residentRows, visitWhen } from "@/lib/home";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const [{ t }, branding] = await Promise.all([words(await signedIn()), getBranding()]);
  // The layout's "%s | Agency" template skips a page in its own segment, so the home page writes the whole title.
  return { title: { absolute: branding ? `${t.home} | ${branding.displayName}` : t.home } };
}

/**
 * PORTAL-02, D-132: the portal's home, in the home page standard's order. The title and one line (today, and
 * who the portal is for), then To do (plans to sign, courses to finish), then the panels. A family's panels:
 * the next visit, plans in use, recent visits, the team and the office. A facility's: its residents by
 * initials only (D-67: shift staff share the screen), the crisis card on a computer, who is on shift and
 * the staff's training (a house manager), and the office. No tables, filters or search on a home.
 */
export default async function HomePage({ searchParams }: { searchParams: Promise<{ todo?: string }> }) {
  const expanded = (await searchParams).todo === "all";
  const [branding, me] = await Promise.all([getBranding(), signedIn()]);
  if (!branding) notFound();
  const { lang, t } = await words(me);
  const other = lang === "en" ? "es" : "en";

  return (
    <>
      <TopBar
        mark={<AgencyMark branding={branding} size="sm" />}
        title={t.home}
        language={<LanguageLink to={other} label={t.otherLanguage} back="/" />}
        className={READING}
      />
      <main className={`${PAGE} ${READING} flex flex-col gap-4 md:gap-6`}>
        {/* One fetch holds every panel, so the whole body waits on one boundary, with grey bars the size of what comes. */}
        <Suspense fallback={<HomeLoading label={t.homeLoading} />}>
          <HomeBody branding={branding} lang={lang} t={t} expanded={expanded} />
        </Suspense>
      </main>
    </>
  );
}

async function HomeBody({ branding, lang, t, expanded }: { branding: Branding; lang: Lang; t: PortalWords; expanded: boolean }) {
  const home = await apiJson<PortalHome>("/portal/home");
  if (!home) notFound();
  const facility = home.me.facility;
  const today = label(weekday(home.today, lang), lang);
  const jobs = homeJobs(home, lang, t);
  const todo: TodoItem[] = jobs.map((j) => ({
    id: j.id,
    what: j.what,
    why: j.why,
    tone: j.kind === "sign" ? "warning" : "waiting",
    icon: TODO_ICON[j.kind === "sign" ? "warning" : "waiting"],
    action: (
      <TodoLink href={j.href} primary={j.kind === "sign"}>
        {j.button}
      </TodoLink>
    ),
  }));

  return (
    <>
      <p className="max-w-prose text-sm text-secondary md:text-base">
        {today}
        {" · "}
        {facility ? (
          homesLine(home, lang, t)
        ) : (
          <>
            {t.signedInFor} <span className="font-semibold text-base-content">{joinNames(home, lang)}</span>
          </>
        )}
      </p>

      {/* Under 1024 px the crisis line is a large card at the top; from 1024 px it is in the sidebar. */}
      {branding.crisisLineNumber && (
        <a
          href={telHref(branding.crisisLineNumber)}
          className="flex min-h-16 items-center gap-3 rounded-box bg-primary px-4 py-3 text-primary-content no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:px-5 md:py-4 lg:hidden"
        >
          <PhoneCall aria-hidden className="size-6 shrink-0" />
          <span className="flex flex-col">
            <span className="font-semibold">{t.callCrisis}</span>
            <span className="text-sm">
              {branding.crisisLineNumber} · {t.crisisAnyTime}
            </span>
          </span>
        </a>
      )}

      <HomeTodo items={todo} total={todo.length} allHref={TODO_ALL} expanded={expanded} words={t.homeParts} />

      <HomePanels>
        {facility ? (
          <>
            <Residents home={home} agency={branding.shortName ?? branding.displayName} lang={lang} t={t} />
            {branding.crisisLineNumber && <HappeningNow phone={branding.crisisLineNumber} t={t} />}
            {home.onShift && <OnShift people={home.onShift} lang={lang} today={home.today} t={t} />}
            {home.houseTraining && <StaffTrainingPanel training={home.houseTraining} lang={lang} t={t} />}
          </>
        ) : (
          <>
            <NextVisits home={home} officePhone={branding.supportPhone} lang={lang} t={t} />
            <PlansInUse home={home} lang={lang} t={t} />
            <RecentVisits home={home} lang={lang} t={t} />
            <YourTeam home={home} t={t} />
          </>
        )}
        <Office phone={branding.supportPhone} email={branding.supportEmail} t={t} />
      </HomePanels>
    </>
  );
}

/** "See all N" when a panel holds more than its rows. */
const seeAll = (n: number, href: string, t: PortalWords) => (n > PANEL_ROWS ? { href, label: t.homeParts.seeAll(n) } : null);

/** A next visit's day as a tile, "WED" over "3": the day reads at a glance. */
function DayTile({ day, lang }: { day: string; lang: Lang }) {
  const tile = dayTile(day, lang);
  return (
    <span aria-hidden className="flex size-12 shrink-0 flex-col items-center justify-center rounded-field bg-primary/10 text-primary">
      <span className="text-xs font-semibold">{tile.weekday}</span>
      <span className="text-lg leading-6 font-semibold">{tile.date}</span>
    </span>
  );
}

/** "Daniela Ortiz" → "DO", for the team's avatars. */
const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]!)
    .slice(0, 2)
    .join("")
    .toLocaleUpperCase();

/** PORTAL-02: each client's next visit: when, who comes (by role) and where, then "Can't make it?" with the office's number. */
function NextVisits({ home, officePhone, lang, t }: { home: PortalHome; officePhone: string | null; lang: Lang; t: PortalWords }) {
  const many = home.me.clients.length > 1;
  const rows = home.me.clients.map((c) => ({ client: c, visit: home.nextVisits.find((x) => x.clientId === c.id) ?? null }));
  return (
    <HomePanel
      title={many ? t.nextVisits : t.nextVisit}
      icon={<CalendarDays />}
      more={
        officePhone && home.nextVisits.length > 0 ? (
          <>
            <span className="text-sm text-secondary">{t.cantMakeIt}</span>
            <PanelLink href={telHref(officePhone)}>
              <Phone aria-hidden className="size-4" />
              {t.callOffice}
            </PanelLink>
          </>
        ) : undefined
      }
    >
      <HomeRows>
        {rows.map(({ client, visit }) => {
          if (!visit) return <HomeRow key={client.id} title={t.noVisit} line={many ? client.name : undefined} />;
          const when = visitWhen(visit, home.today, lang, t);
          const who = `${t.with(visit.staff.name, visit.staff.role, visit.staff.form)} · ${t.visitPlace[visit.place]}`;
          return <HomeRow key={client.id} lead={<DayTile day={visit.start.day} lang={lang} />} title={`${when.day} · ${when.time}`} line={many ? `${client.name} · ${who}` : who} />;
        })}
      </HomeRows>
    </HomePanel>
  );
}

/** A family's plans in use, one tap from home; the rest of their papers are in Documents. */
function PlansInUse({ home, lang, t }: { home: PortalHome; lang: Lang; t: PortalWords }) {
  if (!home.plans.length) return null;
  const many = home.me.clients.length > 1;
  const name = new Map(home.me.clients.map((c) => [c.id, c.name]));
  return (
    <HomePanel title={t.plansInUse} icon={<FileText />} all={seeAll(home.plans.length, "/documents", t)}>
      <HomeRows>
        {home.plans.slice(0, PANEL_ROWS).map((p) => (
          <HomeRow
            key={p.planId}
            href={`/plans/${p.planId}`}
            title={p.title}
            line={[many ? name.get(p.clientId) : null, t.version(p.version), t.finalOn(longDay(p.finalOn, lang, home.today))].filter(Boolean).join(" · ")}
          />
        ))}
      </HomeRows>
    </HomePanel>
  );
}

/** PORTAL-02: the family's last visits that happened: the day, who came and how long. Never what it was for. */
function RecentVisits({ home, lang, t }: { home: PortalHome; lang: Lang; t: PortalWords }) {
  const many = home.me.clients.length > 1;
  const name = new Map(home.me.clients.map((c) => [c.id, c.name]));
  return (
    <HomePanel title={t.recentVisits} icon={<Repeat />}>
      {home.recentVisits.length === 0 ? (
        <PanelEmpty>{t.noRecentVisits}</PanelEmpty>
      ) : (
        <HomeRows>
          {home.recentVisits.slice(0, PANEL_ROWS).map((v, i) => (
            <HomeRow
              key={i}
              title={label(weekday(v.day, lang), lang)}
              line={many ? `${name.get(v.clientId)} · ${v.staff}` : v.staff}
              end={<span className="text-sm whitespace-nowrap text-secondary tabular-nums">{t.visitLength(v.minutes)}</span>}
            />
          ))}
        </HomeRows>
      )}
    </HomePanel>
  );
}

/**
 * PORTAL-02: who works with the family, by name and role, the BCBA supervisor last. Every person shows:
 * no other page lists the team, so a "See all" would have nowhere to go.
 */
function YourTeam({ home, t }: { home: PortalHome; t: PortalWords }) {
  if (!home.team.length) return null;
  const many = home.me.clients.length > 1;
  const name = new Map(home.me.clients.map((c) => [c.id, c.name]));
  return (
    <HomePanel title={t.yourTeam} icon={<Users />}>
      <HomeRows>
        {home.team.map((m) => (
          <HomeRow
            key={`${m.clientId}-${m.name}`}
            lead={
              <Avatar size="sm" aria-hidden>
                {initialsOf(m.name)}
              </Avatar>
            }
            title={m.name}
            line={[t.teamRole(m.role, m.form), many ? name.get(m.clientId) : null].filter(Boolean).join(" · ")}
          />
        ))}
      </HomeRows>
    </HomePanel>
  );
}

/** The office's phone and email, at every width: a phone reads it last. */
function Office({ phone, email, t }: { phone: string | null; email: string | null; t: PortalWords }) {
  if (!phone && !email) return null;
  return (
    <HomePanel title={t.office} icon={<Phone />} more={<span className="text-sm text-secondary">{t.officeHelp}</span>}>
      <HomeRows>
        {phone && <HomeRow href={telHref(phone)} title={t.callOffice} line={phone} />}
        {email && <HomeRow href={`mailto:${email}`} title={t.emailOffice} line={email} />}
      </HomeRows>
    </HomePanel>
  );
}

/**
 * A facility's residents, by initials only (the API names them so, D-67). A row with a plan opens that plan
 * (D-64). Under the rows, who else sees the list.
 */
function Residents({ home, agency, lang, t }: { home: PortalHome; agency: string; lang: Lang; t: PortalWords }) {
  const rows = residentRows(home, lang, t);
  return (
    <HomePanel title={t.residents(agency)} icon={<Users />} count={rows.length} all={seeAll(rows.length, "/documents", t)} more={<span className="text-sm text-secondary">{home.me.houseManager ? t.houseManagerNote : t.facilityNote}</span>}>
      <HomeRows>
        {rows.slice(0, PANEL_ROWS).map((r) => {
          const end = r.fresh ? (
            <Badge color="warning" variant="soft" size="sm">
              {t.readUpdate}
            </Badge>
          ) : undefined;
          return r.planId ? (
            <HomeRow key={r.id} href={`/plans/${r.planId}`} title={r.who} line={r.line} end={end} />
          ) : (
            <HomeRow key={r.id} title={r.who} line={r.line} end={end} />
          );
        })}
      </HomeRows>
    </HomePanel>
  );
}

/** A facility on a computer: the crisis line with what to say. Smaller screens have the large card at the top. */
function HappeningNow({ phone, t }: { phone: string; t: PortalWords }) {
  return (
    <div className="hidden lg:block">
      <HomePanel title={t.happeningNow} icon={<PhoneCall />}>
        <div className="flex flex-col items-start gap-2 border-t border-base-200 px-5 py-3">
          <a href={telHref(phone)} aria-label={t.callNumber(phone)} className="btn btn-primary">
            <PhoneCall aria-hidden className="size-5" />
            {t.callNow}
          </a>
          <p className="font-semibold">{phone}</p>
          <p className="text-sm text-secondary">{t.happeningNowHelp}</p>
        </div>
      </HomePanel>
    </div>
  );
}

/** PORTAL-04: for a house manager, who is working now, from the roster they keep. */
function OnShift({ people, lang, today, t }: { people: PortalOnShift[]; lang: Lang; today: string; t: PortalWords }) {
  return (
    <HomePanel title={t.onShiftTitle} icon={<Clock />} count={people.length} all={{ href: "/shifts", label: t.seeRoster }}>
      {people.length === 0 ? (
        <PanelEmpty>{t.noOneOnShift}</PanelEmpty>
      ) : (
        <HomeRows>
          {people.slice(0, PANEL_ROWS).map((p) => (
            <HomeRow
              key={p.name}
              lead={<span aria-hidden className="size-2 shrink-0 rounded-full bg-success" />}
              title={p.name}
              line={t.until(p.until.day === today ? clock(p.until.time, lang) : `${clock(p.until.time, lang)} (${t.nextDay})`)}
            />
          ))}
        </HomeRows>
      )}
    </HomePanel>
  );
}

/** PORTAL-04: a house manager's view of the staff's training: up to three courses, how many finished, and a bar. */
function StaffTrainingPanel({ training, lang, t }: { training: PortalHouseTraining; lang: Lang; t: PortalWords }) {
  return (
    <HomePanel title={t.staffTraining} icon={<GraduationCap />} all={{ href: "/training#staff", label: t.seeStaffTraining }}>
      {training.courses.length === 0 ? (
        <PanelEmpty>{t.noStaffCourses}</PanelEmpty>
      ) : (
        <HomeRows>
          {training.courses.slice(0, PANEL_ROWS).map((c) => {
            const text = t.staffFinished(c.done, c.total, localize(c.title, lang));
            return (
              <HomeRow
                key={c.id}
                title={localize(c.title, lang)}
                line={t.staffDone(c.done, c.total)}
                end={<Progress value={c.done} max={c.total} color="primary" aria-label={text} className="w-20 sm:w-28" />}
              />
            );
          })}
        </HomeRows>
      )}
    </HomePanel>
  );
}

/** Grey bars the size of the line, To do and two panels. */
function HomeLoading({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <Skeleton className="h-5 w-72 max-w-full" />
      <HomePanelLoading rows={2} label={label} />
      <HomePanels>
        <HomePanelLoading label={label} />
        <HomePanelLoading label={label} />
      </HomePanels>
    </div>
  );
}
