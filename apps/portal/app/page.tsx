import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import { clickableCardClasses } from "@wizeworks/silicaui-react/server";
import type { PortalClient, PortalHome, PortalTeamRole, PortalVisit } from "@tendline/contracts";
import type { Lang, PortalWords, Terms } from "@tendline/i18n";
import { AgencyMark } from "@tendline/ui/agency-mark";
import { ChevronRight, FileText, Mail, PenLine, PhoneCall } from "@tendline/ui/icons";
import { CourseCard } from "@/components/course-card";
import { LanguageLink, PAGE, READING, TopBar } from "@/components/top-bar";
import { apiJson, getBranding } from "@/lib/api";
import { clock, daysBetween, initials, label, longDay, telHref, weekday } from "@/lib/format";
import { words } from "@/lib/lang";

/** A plan made final this many days ago or less shows "Read update" on a facility's list. */
const UPDATE_DAYS = 7;

/** "Adrian S." or "Adrian S. and Bea O." */
const joinNames = (list: PortalClient[], lang: Lang) => new Intl.ListFormat(lang, { type: "conjunction" }).format(list.map((c) => c.name));

/**
 * PORTAL-02: the portal's home. A family sees the crisis line, anything that
 * waits for their signature, each client's next visit, their recent visits and
 * team, and a course still to finish (PORTAL-04). A facility sees its residents
 * by initials only: shift staff share the screen.
 */
export default async function HomePage() {
  const branding = await getBranding();
  const home = await apiJson<PortalHome>("/portal/home");
  if (!branding || !home) notFound();
  const { lang, t, terms } = await words(home.me);
  const facility = home.me.facility;
  const family = !facility;
  const firstName = home.me.name.split(/\s+/)[0] ?? home.me.name;
  const other = lang === "en" ? "es" : "en";

  return (
    <>
      <TopBar
        mark={<AgencyMark branding={branding} size="sm" />}
        title={facility ? home.me.name : t.hi(firstName)}
        language={<LanguageLink to={other} label={t.otherLanguage} back="/" />}
        className={READING}
      />
      <main className={`${PAGE} ${READING} flex flex-col gap-3.5 md:gap-5`}>
        {facility ? (
          <p className="text-sm text-secondary md:text-base">{t.facilityNote}</p>
        ) : (
          <div className="flex flex-col gap-0.5">
            <span className="text-sm text-secondary">{t.signedInFor}</span>
            <span className="text-xl font-semibold">{joinNames(home.me.clients, lang)}</span>
          </div>
        )}

        {/* A phone reads one column: crisis line, to sign, next visit, courses, plans, recent visits, team.
            From 768 px the visits and plans are on the left, recent visits under the next one, and
            courses and the team on the right. From 1024 px the crisis line is in the page heading,
            so its large card is for smaller screens. */}
        <div className="flex flex-col gap-3.5 md:grid md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start md:gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="contents md:flex md:flex-col md:gap-5">
            {home.toSign.length > 0 && (
              <div className="order-2 flex flex-col gap-3.5 md:gap-3">
                {home.toSign.map((s) => (
                  <Link
                    key={s.planId}
                    href={`/plans/${s.planId}`}
                    className={clickableCardClasses({ className: "flex-row items-center gap-3 bg-warning/10 px-4 py-3.5 text-base-content no-underline md:px-5 md:py-4" })}
                  >
                    <PenLine aria-hidden className="size-5.5 shrink-0 text-warning" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-semibold">
                        {t.signThe(s.title)}
                        {home.me.clients.length > 1 && <span className="font-normal"> · {facility ? initials(s.client.name) : s.client.name}</span>}
                      </span>
                      <span className="text-sm text-warning">{t.requestedBy(s.requestedBy, longDay(s.sentOn, lang, home.today))}</span>
                    </span>
                    {/* A phone has room for the chevron only; wider, the banner says what it opens. */}
                    <span className="hidden shrink-0 font-semibold text-primary md:inline">{t.reviewAndSign}</span>
                    <ChevronRight aria-hidden className="size-4.5 shrink-0 md:hidden" />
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
            {family && home.plans.length > 0 && (
              <div className="order-5">
                <PlansInUse home={home} lang={lang} t={t} />
              </div>
            )}
            {family && (
              <div className="order-6 md:order-4">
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
                <YourTeam home={home} t={t} terms={terms} />
              </div>
            )}
            {/* A phone has the office one tap away in Help; a wider screen shows it here. */}
            {(branding.supportPhone || branding.supportEmail) && (
              <Card className="order-8 hidden md:flex">
                <CardBody className="gap-2 px-5 py-4">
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

/** When a visit is: "today 4:00 PM" style words for a list, or the full day and time. */
function visitWhen(v: PortalVisit, today: string, lang: Lang) {
  return { day: v.start.day === today ? null : weekday(v.start.day, lang), time: clock(v.start.time, lang) };
}

function NextVisits({ home, officePhone, lang, t }: { home: PortalHome; officePhone: string | null; lang: Lang; t: PortalWords }) {
  const many = home.me.clients.length > 1;
  return (
    <Card>
      <CardBody className="gap-2.5 px-4 py-3.5 md:px-5 md:py-4">
        <Heading level={2} size={6}>{many ? t.nextVisits : t.nextVisit}</Heading>
        {home.me.clients.map((c) => {
          const v = home.nextVisits.find((x) => x.clientId === c.id);
          return (
            <div key={c.id} className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                {many && <span className="text-sm font-medium text-secondary">{c.name}</span>}
                {v ? (
                  <>
                    <span className="font-semibold">
                      {v.start.day === home.today ? t.today : label(weekday(v.start.day, lang), lang)} · <span className="whitespace-nowrap">{clock(v.start.time, lang)}</span>
                    </span>
                    <span className="text-sm text-secondary">{t.with(v.staff.name, v.staff.role)}</span>
                  </>
                ) : (
                  <span className="text-secondary">{t.noVisit}</span>
                )}
              </div>
              {v && officePhone && (
                <a href={telHref(officePhone)} className="link link-hover -my-3 inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-primary">
                  {t.cantMakeIt}
                </a>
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
      <CardBody className="gap-1 px-4 pt-3.5 pb-1 md:px-5 md:pt-4">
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
    <Card>
      <CardBody className="gap-2 px-4 py-3.5 md:px-5 md:py-4">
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
                    <span className="font-mono">{t.visitLength(v.minutes)}</span>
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
function YourTeam({ home, t, terms }: { home: PortalHome; t: PortalWords; terms: Terms }) {
  const many = home.me.clients.length > 1;
  const name = new Map(home.me.clients.map((c) => [c.id, c.name]));
  const role = (r: PortalTeamRole) => (r === "supervisor" ? t.teamSupervisor : terms.caseRole[r]);
  return (
    <Card>
      <CardBody className="gap-1 px-4 pt-3.5 pb-1 md:px-5 md:pt-4">
        <Heading level={2} size={6}>{t.yourTeam}</Heading>
        <ul className="flex flex-col">
          {home.team.map((m) => (
            <li key={`${m.clientId}-${m.name}`} className="flex flex-col gap-0.5 border-t border-base-300 py-2.5 first:border-t-0">
              <span className="font-medium">{m.name}</span>
              <span className="text-sm text-secondary">{[role(m.role), many ? name.get(m.clientId) : null].filter(Boolean).join(" · ")}</span>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}

/**
 * A facility's residents, by initials only: shift staff share the screen. A
 * phone or tablet reads a list; from 1024 px a table with the plan, the next
 * visit and "Read the update" on a plan made final in the last 7 days.
 */
function Residents({ home, agency, lang, t }: { home: PortalHome; agency: string; lang: Lang; t: PortalWords }) {
  const rows = home.me.clients.map((c) => {
    const plan = home.plans.find((p) => p.clientId === c.id);
    const v = home.nextVisits.find((x) => x.clientId === c.id);
    const when = v ? visitWhen(v, home.today, lang) : null;
    const fresh = plan ? daysBetween(plan.finalOn, home.today) <= UPDATE_DAYS : false;
    return { id: c.id, who: initials(c.name), plan, when, fresh };
  });
  return (
    <Card>
      <CardBody className="gap-1 px-4 pt-3.5 pb-1 md:px-5 md:pt-4 lg:pb-4">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={6}>{t.residents(agency)}</Heading>
          <span className="text-sm text-secondary">{home.me.clients.length}</span>
        </div>
        <ul className="flex flex-col lg:hidden">
          {rows.map(({ id, who, plan, when, fresh }) => {
            const detail = [
              plan ? t.residentPlan(plan.version) : t.noPlanYet,
              when ? (when.day ? t.visitOn(`${when.day} ${when.time}`) : t.visitToday(when.time)) : null,
            ]
              .filter(Boolean)
              .join(" · ");
            const body = (
              <>
                <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                  <span className="font-semibold">{who}</span>
                  <span className="text-sm text-secondary">{detail}</span>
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
        <Table wrapperClassName="hidden lg:block">
          <caption className="sr-only">{t.residents(agency)}</caption>
          <thead>
            <tr>
              <th scope="col">{t.colResident}</th>
              <th scope="col">{t.colPlan}</th>
              <th scope="col">{t.colNextVisit}</th>
              <th scope="col">
                <span className="sr-only">{t.colStatus}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ id, who, plan, when, fresh }) => (
              <tr key={id}>
                <th scope="row" className="font-semibold">{who}</th>
                <td>
                  {plan ? (
                    <span className="flex flex-col gap-0.5">
                      <Link href={`/plans/${plan.planId}`} className="link link-hover font-semibold text-primary">
                        {t.planVersion(plan.version)}
                      </Link>
                      {fresh && <span className="text-sm text-secondary">{t.finalOn(longDay(plan.finalOn, lang, home.today))}</span>}
                    </span>
                  ) : (
                    <span className="text-secondary">{t.noPlanYet}</span>
                  )}
                </td>
                <td>
                  {when ? (
                    <span className="flex flex-col gap-0.5">
                      <span className="whitespace-nowrap">{when.day ? label(when.day, lang) : t.today}</span>
                      <span className="text-sm text-secondary">{when.time}</span>
                    </span>
                  ) : (
                    <span className="text-secondary">{t.notBooked}</span>
                  )}
                </td>
                <td>
                  {fresh && (
                    <Badge color="warning" variant="soft">
                      {t.readUpdate}
                    </Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </CardBody>
    </Card>
  );
}
