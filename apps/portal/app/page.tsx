import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, CardBody, Collapse, CollapseContent, CollapseTitle, Heading, Progress, Table } from "@wizeworks/silicaui-react";
import { clickableCardClasses } from "@wizeworks/silicaui-react/server";
import type { HouseTrainingState, PortalClient, PortalHome, PortalHouseTraining, PortalOnShift, PortalVisit } from "@tendline/contracts";
import { localize, type Lang, type PortalWords } from "@tendline/i18n";
import { AgencyMark } from "@tendline/ui/agency-mark";
import { ChevronRight, FileText, Mail, PenLine, PhoneCall } from "@tendline/ui/icons";
import { CourseCard } from "@/components/course-card";
import { LanguageLink, PAGE, READING, TopBar } from "@/components/top-bar";
import { apiJson, getBranding } from "@/lib/api";
import { clock, daysBetween, label, longDay, telHref, weekday } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const [{ t }, branding] = await Promise.all([words(await signedIn()), getBranding()]);
  // The layout's "%s | Agency" template skips a page in its own segment, so the home page writes the whole title.
  return { title: { absolute: branding ? `${t.home} | ${branding.displayName}` : t.home } };
}

/** A plan made final this many days ago or less shows "Read update" on a facility's list. */
const UPDATE_DAYS = 7;

/** "Adrian S." or "Adrian S. and Bea O." */
const joinNames = (list: PortalClient[], lang: Lang) => new Intl.ListFormat(lang, { type: "conjunction" }).format(list.map((c) => c.name));

/**
 * PORTAL-02: the portal's home. A family sees the crisis line, anything that
 * waits for their signature, each client's next visit, their recent visits and
 * team, and a course still to finish (PORTAL-04). A facility sees its residents
 * by initials only (the API names them so, D-67): shift staff share the screen.
 */
export default async function HomePage() {
  const branding = await getBranding();
  const home = await apiJson<PortalHome>("/portal/home");
  if (!branding || !home) notFound();
  const { lang, t } = await words(home.me);
  const facility = home.me.facility;
  const family = !facility;
  const firstName = home.me.name.split(/\s+/)[0] ?? home.me.name;
  const other = lang === "en" ? "es" : "en";

  return (
    <>
      <TopBar
        mark={<AgencyMark branding={branding} size="sm" />}
        title={t.hi(firstName)}
        language={<LanguageLink to={other} label={t.otherLanguage} back="/" />}
        className={READING}
      />
      <main className={`${PAGE} ${READING} flex flex-col gap-4 md:gap-5`}>
        {facility ? (
          <HomesLine home={home} lang={lang} t={t} />
        ) : (
          <div className="flex flex-col gap-0.5">
            <span className="text-sm text-secondary">{t.signedInFor}</span>
            <span className="text-xl font-semibold">{joinNames(home.me.clients, lang)}</span>
          </div>
        )}

        {/* A phone reads one column: crisis line, to sign, next visit, courses, plans, recent visits, team, office.
            From 768 px the same order splits in two: to sign, next visit, plans and recent visits on the
            left; courses, the team and the office on the right. From 1024 px the crisis line is in the page heading,
            so its large card is for smaller screens. */}
        <div className="flex flex-col gap-3.5 md:grid md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start md:gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="contents md:flex md:flex-col md:gap-5">
            {home.toSign.length > 0 && (
              <div className="order-2 flex flex-col gap-3.5 md:gap-3">
                {home.toSign.map((s) => (
                  <Link
                    key={s.planId}
                    href={`/plans/${s.planId}`}
                    className={clickableCardClasses({ className: "flex-row flex-wrap items-center gap-3 bg-warning/10 px-4 py-3.5 text-base-content no-underline md:flex-nowrap md:px-5 md:py-4" })}
                  >
                    <PenLine aria-hidden className="size-5.5 shrink-0 text-warning" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-semibold">
                        {t.signThe(s.title)}
                        {home.me.clients.length > 1 && <span className="font-normal"> · {s.client.name}</span>}
                      </span>
                      <span className="text-sm text-warning">
                        {s.signBy ? t.signByAsk(s.requestedBy, longDay(s.signBy, lang, home.today)) : t.requestedBy(s.requestedBy, longDay(s.sentOn, lang, home.today))}
                      </span>
                    </span>
                    {/* The whole banner is the link; its action looks like the button it is. A phone puts it on its own line. */}
                    <span className="btn btn-primary w-full shrink-0 md:w-auto">{t.reviewAndSign}</span>
                  </Link>
                ))}
              </div>
            )}
            <div className="order-3">
              {facility ? (
                <Residents home={home} agency={branding.shortName ?? branding.displayName} lang={lang} t={t} />
              ) : (
                <NextVisits home={home} officePhone={branding.supportPhone} lang={lang} t={t} />
              )}
            </div>
            {home.onShift && (
              <div className="order-5">
                <OnShift people={home.onShift} lang={lang} today={home.today} t={t} />
              </div>
            )}
            {home.houseTraining && (
              <div className="order-5">
                <HouseTraining training={home.houseTraining} lang={lang} today={home.today} t={t} />
              </div>
            )}
            {family && home.plans.length > 0 && (
              <div className="order-5">
                <PlansInUse home={home} lang={lang} t={t} />
              </div>
            )}
            {family && (
              <div className="order-6">
                <RecentVisits home={home} lang={lang} t={t} />
              </div>
            )}
          </div>

          <div className="contents md:flex md:flex-col md:gap-5">
            {branding.crisisLineNumber && (
              <a
                href={telHref(branding.crisisLineNumber)}
                className="order-1 flex min-h-16 items-center lg:hidden gap-3 rounded-box bg-primary px-4 py-3 text-primary-content no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:px-5 md:py-4"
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
            {/* A facility on a computer: the crisis line with what to say. Smaller screens have the large card above. */}
            {facility && branding.crisisLineNumber && (
              <Card className="order-1 hidden lg:flex">
                <CardBody className="gap-3">
                  <Heading level={2} size={6}>{t.happeningNow}</Heading>
                  <a href={telHref(branding.crisisLineNumber)} aria-label={t.callNumber(branding.crisisLineNumber)} className="btn btn-primary justify-start">
                    <PhoneCall aria-hidden className="size-5" />
                    {t.callNow}
                  </a>
                  <p className="font-semibold">{branding.crisisLineNumber}</p>
                  <p className="text-sm text-secondary">{t.happeningNowHelp}</p>
                </CardBody>
              </Card>
            )}
            {home.training.some((c) => !c.completedOn) && (
              <div className="order-4 flex flex-col gap-3.5 md:gap-5">
                {home.training
                  .filter((c) => !c.completedOn)
                  .map((c) => (
                    <CourseCard key={c.enrollmentId} course={c} lang={lang} t={t} today={home.today} showClient={home.me.clients.length > 1} />
                  ))}
              </div>
            )}
            {family && home.team.length > 0 && (
              <div className="order-7">
                <YourTeam home={home} t={t} />
              </div>
            )}
            {/* The office, at every width: a phone reads it last. */}
            {(branding.supportPhone || branding.supportEmail) && (
              <Card className="order-8">
                <CardBody className="gap-2">
                  <Heading level={2} size={6}>{t.office}</Heading>
                  <p className="text-sm text-secondary">{t.officeHelp}</p>
                  <div className="flex flex-col gap-1">
                    {branding.supportPhone && (
                      <a href={telHref(branding.supportPhone)} className="link link-hover inline-flex min-h-9 items-center gap-2 font-semibold text-primary">
                        <PhoneCall aria-hidden className="size-4" />
                        {branding.supportPhone}
                      </a>
                    )}
                    {branding.supportEmail && (
                      <a href={`mailto:${branding.supportEmail}`} className="link link-hover inline-flex min-h-9 items-center gap-2 font-semibold break-all text-primary">
                        <Mail aria-hidden className="size-4" />
                        {branding.supportEmail}
                      </a>
                    )}
                  </div>
                </CardBody>
              </Card>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

/** A next visit's day and time, as the family home and a facility's list both write it: "Today" or "Thu, December 17", and "10:45 AM". */
function visitWhen(v: PortalVisit, today: string, lang: Lang, t: PortalWords) {
  return { day: v.start.day === today ? t.today : label(weekday(v.start.day, lang), lang), time: clock(v.start.time, lang) };
}

/**
 * Under a facility's greeting: the home and how many residents it has, "Sunrise Group Home · 5 residents".
 * Residents in two or three homes name them all; more than three say how many homes.
 */
function HomesLine({ home, lang, t }: { home: PortalHome; lang: Lang; t: PortalWords }) {
  const homes = home.homes.length > 3 ? t.homesCount(home.homes.length) : new Intl.ListFormat(lang, { type: "conjunction" }).format(home.homes.map((h) => h.name));
  const count = t.residentCount(home.me.clients.length);
  return homes ? (
    <p className="text-xl font-semibold">
      {homes}
      {/* The dot stays with the home's name and the count stays whole when a phone wraps the line. */}
      <span className="font-normal whitespace-nowrap text-secondary">{`\u00a0· ${count}`}</span>
    </p>
  ) : (
    <p className="text-xl font-semibold">{count}</p>
  );
}

function NextVisits({ home, officePhone, lang, t }: { home: PortalHome; officePhone: string | null; lang: Lang; t: PortalWords }) {
  const many = home.me.clients.length > 1;
  return (
    <Card>
      <CardBody className="gap-2.5">
        <Heading level={2} size={6}>{many ? t.nextVisits : t.nextVisit}</Heading>
        {home.me.clients.map((c) => {
          const v = home.nextVisits.find((x) => x.clientId === c.id);
          const when = v ? visitWhen(v, home.today, lang, t) : null;
          return (
            <div key={c.id} className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 flex-col gap-0.5">
                {many && <span className="text-sm font-medium text-secondary">{c.name}</span>}
                {v && when ? (
                  <>
                    <span className="font-semibold">
                      {when.day} · <span className="whitespace-nowrap">{when.time}</span>
                    </span>
                    <span className="text-sm text-secondary">
                      {t.with(v.staff.name, v.staff.role, v.staff.form)} · {t.visitPlace[v.place]}
                    </span>
                  </>
                ) : (
                  <span className="text-secondary">{t.noVisit}</span>
                )}
              </div>
              {v && officePhone && (
                <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                  <span className="text-sm text-secondary">{t.cantMakeIt}</span>
                  <a href={telHref(officePhone)} className="btn btn-sm min-h-11 sm:min-h-9">
                    <PhoneCall aria-hidden className="size-4" />
                    {t.callOffice}
                  </a>
                </div>
              )}
            </div>
          );
        })}
      </CardBody>
    </Card>
  );
}

/** A family's plans in use, one tap from home. The rest of their papers are in Documents. */
function PlansInUse({ home, lang, t }: { home: PortalHome; lang: Lang; t: PortalWords }) {
  if (!home.plans.length) return null;
  const many = home.me.clients.length > 1;
  const name = new Map(home.me.clients.map((c) => [c.id, c.name]));
  return (
    <Card>
      <CardBody className="gap-1 pb-1">
        <Heading level={2} size={6}>{t.plansInUse}</Heading>
        <ul className="flex flex-col">
          {home.plans.map((p) => (
            <li key={p.planId} className="border-t border-base-300 first:border-t-0">
              <Link href={`/plans/${p.planId}`} className="flex min-h-14 items-center gap-3 py-3 text-base-content no-underline">
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-field bg-primary/10 text-primary">
                  <FileText className="size-4.5" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-semibold">{p.title}</span>
                  <span className="text-sm text-secondary">
                    {[many ? name.get(p.clientId) : null, t.finalOn(longDay(p.finalOn, lang, home.today))].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-4.5 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}

/** PORTAL-02: the family's last visits that happened: the day, who came and how long. Never what it was for. */
function RecentVisits({ home, lang, t }: { home: PortalHome; lang: Lang; t: PortalWords }) {
  const many = home.me.clients.length > 1;
  const name = new Map(home.me.clients.map((c) => [c.id, c.name]));
  return (
    <Card className="card-table">
      <CardBody className="gap-2">
        <Heading level={2} size={6}>{t.recentVisits}</Heading>
        {home.recentVisits.length === 0 ? (
          <p className="text-secondary">{t.noRecentVisits}</p>
        ) : (
          <Table size="sm" stack="md">
            <caption className="sr-only">{t.recentVisits}</caption>
            <thead>
              <tr>
                <th scope="col">{t.colDate}</th>
                {many && <th scope="col">{t.colFor}</th>}
                <th scope="col">{t.colWho}</th>
                <th scope="col" className="text-right">{t.colLength}</th>
              </tr>
            </thead>
            <tbody>
              {home.recentVisits.map((v, i) => (
                <tr key={i}>
                  <th scope="row" className="font-semibold">{label(weekday(v.day, lang), lang)}</th>
                  {many && <td data-label={t.colFor}>{name.get(v.clientId)}</td>}
                  <td data-label={t.colWho}>{v.staff}</td>
                  <td data-label={t.colLength} className="text-right whitespace-nowrap">
                    {t.visitLength(v.minutes)}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </CardBody>
    </Card>
  );
}

/** PORTAL-02: who works with the family, by name and role. */
function YourTeam({ home, t }: { home: PortalHome; t: PortalWords }) {
  const many = home.me.clients.length > 1;
  const name = new Map(home.me.clients.map((c) => [c.id, c.name]));
  return (
    <Card>
      <CardBody className="gap-1 pb-1">
        <Heading level={2} size={6}>{t.yourTeam}</Heading>
        <ul className="flex flex-col">
          {home.team.map((m) => (
            <li key={`${m.clientId}-${m.name}`} className="flex flex-col gap-0.5 border-t border-base-300 py-2.5 first:border-t-0">
              <span className="font-medium">{m.name}</span>
              <span className="text-sm text-secondary">{[t.teamRole(m.role, m.form), many ? name.get(m.clientId) : null].filter(Boolean).join(" · ")}</span>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}

/**
 * A facility's residents, by initials only (the API names them so, D-67): shift
 * staff share the screen. A phone or tablet reads a list; from 1024 px a table
 * with the plan in use by its name, the next visit and "Updated" on a plan made
 * final in the last 7 days. A resident with two plans in use shows the more
 * important one (the API's order: crisis first) and "+1 more". A row with a plan
 * opens that plan, wherever it is clicked (D-64). Under the list, who else sees it.
 */
function Residents({ home, agency, lang, t }: { home: PortalHome; agency: string; lang: Lang; t: PortalWords }) {
  const rows = home.me.clients.map((c) => {
    const [plan, ...others] = home.plans.filter((p) => p.clientId === c.id);
    const v = home.nextVisits.find((x) => x.clientId === c.id);
    const w = v ? visitWhen(v, home.today, lang, t) : null;
    const fresh = plan ? daysBetween(plan.finalOn, home.today) <= UPDATE_DAYS : false;
    return { id: c.id, who: c.name, plan, more: others.length, when: w ? `${w.day} · ${w.time}` : null, fresh };
  });
  return (
    <Card className="card-table">
      <CardBody className="gap-1 pb-1 lg:pb-4">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={6}>{t.residents(agency)}</Heading>
          <span className="text-sm text-secondary">{home.me.clients.length}</span>
        </div>
        <ul className="flex flex-col lg:hidden">
          {rows.map(({ id, who, plan, more, when, fresh }) => {
            const body = (
              <>
                <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                  <span className="font-semibold">{who}</span>
                  <span className="text-sm text-secondary">{plan ? (more ? `${plan.title} ${t.morePlans(more)}` : plan.title) : t.noPlanYet}</span>
                  <span className="text-sm text-secondary">{t.visitOn(when ?? t.notBooked)}</span>
                  {fresh && (
                    <Badge color="warning" variant="soft" className="mt-1">
                      {t.readUpdate}
                    </Badge>
                  )}
                </span>
                {plan && <ChevronRight aria-hidden className="size-4.5 shrink-0" />}
              </>
            );
            return (
              <li key={id} className="border-t border-base-300 first:border-t-0">
                {plan ? (
                  <Link href={`/plans/${plan.planId}`} className="flex min-h-14 items-center gap-3 py-3 text-base-content no-underline">
                    {body}
                  </Link>
                ) : (
                  <div className="flex min-h-14 items-center gap-3 py-3">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
        <Table size="sm" wrapperClassName="hidden lg:block">
          <caption className="sr-only">{t.residents(agency)}</caption>
          <thead>
            <tr>
              <th scope="col">{t.colResident}</th>
              <th scope="col">{t.colPlan}</th>
              <th scope="col">{t.colNextVisit}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ id, who, plan, more, when, fresh }) => (
              <tr key={id} className={plan ? "row-link-host" : undefined}>
                <th scope="row" className="font-semibold">{who}</th>
                <td>
                  {plan ? (
                    <span className="flex flex-col items-start gap-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Link href={`/plans/${plan.planId}`} className="link link-hover font-semibold text-primary row-link">
                          {plan.title}
                        </Link>
                        {more > 0 && <span className="text-sm text-secondary">{t.morePlans(more)}</span>}
                        {fresh && (
                          <Badge color="warning" variant="soft">
                            {t.readUpdate}
                          </Badge>
                        )}
                      </span>
                      {fresh && <span className="text-sm text-secondary">{t.finalOn(longDay(plan.finalOn, lang, home.today))}</span>}
                    </span>
                  ) : (
                    <span className="text-secondary">{t.noPlanYet}</span>
                  )}
                </td>
                <td className="whitespace-nowrap">{when ?? <span className="text-secondary">{t.notBooked}</span>}</td>
              </tr>
            ))}
          </tbody>
        </Table>
        <p className="pt-2 pb-3 text-sm text-secondary lg:pb-0">{home.me.houseManager ? t.houseManagerNote : t.facilityNote}</p>
      </CardBody>
    </Card>
  );
}

const STATE_COLOR: Record<HouseTrainingState, "success" | "info" | "neutral"> = { done: "success", started: "info", not_started: "neutral" };

/**
 * PORTAL-04: a house manager's view of the facility staff's training. Each course with how many finished,
 * as a bar. Under 1024 px "See who" opens each person with their state and when they last signed in;
 * from 1024 px a table: a row per person, a column per course, and Last in.
 */
/** PORTAL-04: for a house manager, who is working now, from the roster they keep. */
function OnShift({ people, lang, today, t }: { people: PortalOnShift[]; lang: Lang; today: string; t: PortalWords }) {
  return (
    <Card>
      <CardBody className="gap-2">
        <Heading level={2} size={6}>{t.onShiftTitle}</Heading>
        {people.length === 0 ? (
          <p className="text-sm text-secondary">{t.noOneOnShift}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {people.map((p) => (
              <li key={p.name} className="flex flex-wrap justify-between gap-x-3">
                <span className="font-semibold">{p.name}</span>
                <span className="text-secondary">{t.until(p.until.day === today ? clock(p.until.time, lang) : `${clock(p.until.time, lang)} (${t.nextDay})`)}</span>
              </li>
            ))}
          </ul>
        )}
        <Link href="/shifts" className="link link-primary w-fit font-semibold">{t.seeRoster}</Link>
      </CardBody>
    </Card>
  );
}

function HouseTraining({ training, lang, today, t }: { training: PortalHouseTraining; lang: Lang; today: string; t: PortalWords }) {
  const stateOf = (p: PortalHouseTraining["people"][number], courseId: string) => p.courses.find((x) => x.courseId === courseId)?.state ?? null;
  const last = (day: string | null) => (day ? longDay(day, lang, today) : t.neverIn);
  return (
    <Card className="card-table">
      <CardBody className="gap-3">
        <div className="flex flex-col gap-0.5">
          <Heading level={2} size={6} id="staff-training">{t.staffTraining}</Heading>
          <p className="text-sm text-secondary">{t.staffTrainingNote}</p>
        </div>
        {training.courses.length === 0 ? (
          <p className="text-sm text-secondary">{t.noStaffCourses}</p>
        ) : (
          <ul aria-labelledby="staff-training" className="flex flex-col gap-3">
            {training.courses.map((c) => {
              const text = t.staffFinished(c.done, c.total, localize(c.title, lang));
              return (
                <li key={c.id} className="flex flex-col gap-1.5">
                  <span>{text}</span>
                  <Progress value={c.done} max={c.total} color="primary" size="lg" aria-label={text} className="w-full" />
                </li>
              );
            })}
          </ul>
        )}
        {training.people.length > 0 && (
          <>
            <Collapse ghost className="lg:hidden">
              <CollapseTitle className="min-h-11 px-0 font-semibold text-primary">{t.seeWho}</CollapseTitle>
              <CollapseContent className="px-0">
                <ul className="flex flex-col">
                  {training.people.map((p, i) => (
                    <li key={i} className="flex flex-col gap-1 border-t border-base-300 py-2.5 first:border-t-0">
                      {/* One course: its state sits beside the name. Several: a line each. */}
                      <span className="flex items-center justify-between gap-3">
                        <span className="font-semibold">{p.name}</span>
                        {training.courses.length === 1 && <StateBadge state={stateOf(p, training.courses[0]!.id)} t={t} />}
                      </span>
                      {training.courses.length > 1 && training.courses.map((c) => {
                        const state = stateOf(p, c.id);
                        return (
                          <span key={c.id} className="flex flex-wrap items-center gap-x-2 text-sm">
                            <span className="text-secondary">{localize(c.title, lang)}:</span>
                            <StateBadge state={state} t={t} />
                          </span>
                        );
                      })}
                      <span className="text-sm text-secondary">{t.lastIn(last(p.lastIn))}</span>
                    </li>
                  ))}
                </ul>
              </CollapseContent>
            </Collapse>
            <Table size="sm" wrapperClassName="hidden lg:block">
              <caption className="sr-only">{t.staffTraining}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.colStaff}</th>
                  {training.courses.map((c) => (
                    <th key={c.id} scope="col">{localize(c.title, lang)}</th>
                  ))}
                  <th scope="col">{t.colLastIn}</th>
                </tr>
              </thead>
              <tbody>
                {training.people.map((p, i) => (
                  <tr key={i}>
                    <th scope="row" className="font-semibold">{p.name}</th>
                    {training.courses.map((c) => {
                      const state = stateOf(p, c.id);
                      return (
                        <td key={c.id}>
                          <StateBadge state={state} t={t} />
                        </td>
                      );
                    })}
                    <td className="whitespace-nowrap">{last(p.lastIn)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </>
        )}
      </CardBody>
    </Card>
  );
}

function StateBadge({ state, t }: { state: HouseTrainingState | null; t: PortalWords }) {
  return state ? (
    <Badge color={STATE_COLOR[state]} variant="soft" className="shrink-0">
      {t.trainingState[state]}
    </Badge>
  ) : (
    <span className="text-sm text-secondary">{t.notAssigned}</span>
  );
}
