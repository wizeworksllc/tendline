// D-132: what the portal's Home holds, worked out apart from the page so it can be tested.
import type { PortalHome, PortalVisit } from "@tendline/contracts";
import { localize, type Lang, type PortalWords } from "@tendline/i18n";
import { nextLesson } from "@tendline/ui/course-parts";
import { clock, daysBetween, label, longDay, weekday } from "./format";

/** A plan made final this many days ago or less shows "Updated" on a facility's list. */
export const UPDATE_DAYS = 7;

/** One job in To do: what, why, and where its one button goes. */
export interface HomeJob {
  id: string;
  kind: "sign" | "course";
  what: string;
  why: string;
  href: string;
  button: string;
}

/**
 * To do, in this order: each plan waiting for their signature, then each course still to finish
 * (PORTAL-03, PORTAL-04). A plan's job names the client only when the person has more than one.
 */
export function homeJobs(home: PortalHome, lang: Lang, t: PortalWords): HomeJob[] {
  const many = home.me.clients.length > 1;
  const sign = home.toSign.map((s) => ({
    id: `sign-${s.planId}`,
    kind: "sign" as const,
    what: many ? `${t.signThe(s.title)} · ${s.client.name}` : t.signThe(s.title),
    why: s.signBy ? t.signByAsk(s.requestedBy, longDay(s.signBy, lang, home.today)) : t.requestedBy(s.requestedBy, longDay(s.sentOn, lang, home.today)),
    href: `/plans/${s.planId}`,
    button: t.reviewAndSign,
  }));
  const courses = home.training
    .filter((c) => !c.completedOn)
    .map((c) => {
      const next = nextLesson(c);
      const why = [many && c.client ? t.forClient(c.client.name) : null, t.progress(c.done, c.lessons.length), t.nextLessonIs(localize(next.title, lang))];
      return {
        id: `course-${c.enrollmentId}`,
        kind: "course" as const,
        what: localize(c.title, lang),
        why: why.filter(Boolean).join(" · "),
        href: `/training/${c.enrollmentId}?lesson=${next.id}`,
        button: c.done ? t.continueCourse : t.startCourse,
      };
    });
  return [...sign, ...courses];
}

/**
 * Where "See all N" under To do goes. Its jobs live on two lists (Documents and Training), so it opens
 * Home itself with every job shown (layout.md: See all on To do).
 */
export const TODO_ALL = "/?todo=all";

/** A next visit's day and time, as the family home and a facility's list both write it: "Today" or "Thu, December 17", and "10:45 AM". */
export function visitWhen(v: PortalVisit, today: string, lang: Lang, t: PortalWords) {
  return { day: v.start.day === today ? t.today : label(weekday(v.start.day, lang), lang), time: clock(v.start.time, lang) };
}

/**
 * Under a facility's title: the home and how many residents it has, "Sunrise Group Home · 5 residents".
 * Residents in two or three homes name them all; more than three say how many homes.
 */
export function homesLine(home: PortalHome, lang: Lang, t: PortalWords): string {
  const count = t.residentCount(home.me.clients.length);
  if (!home.homes.length) return count;
  const homes = home.homes.length > 3 ? t.homesCount(home.homes.length) : new Intl.ListFormat(lang, { type: "conjunction" }).format(home.homes.map((h) => h.name));
  return `${homes} · ${count}`;
}

/** "Adrian S." or "Adrian S. and Bea O." */
export const joinNames = (home: PortalHome, lang: Lang) => new Intl.ListFormat(lang, { type: "conjunction" }).format(home.me.clients.map((c) => c.name));

/**
 * A facility's residents, by initials only (the API names them so, D-67), each with the plan in use that
 * matters most (the API's order: crisis first), "+1 more", "Updated" for a plan made final in the last
 * UPDATE_DAYS days, and the next visit.
 */
export function residentRows(home: PortalHome, lang: Lang, t: PortalWords) {
  return home.me.clients.map((c) => {
    const [plan, ...others] = home.plans.filter((p) => p.clientId === c.id);
    const v = home.nextVisits.find((x) => x.clientId === c.id);
    const w = v ? visitWhen(v, home.today, lang, t) : null;
    const planLine = plan ? (others.length ? `${plan.title} ${t.morePlans(others.length)}` : plan.title) : t.noPlanYet;
    return {
      id: c.id,
      who: c.name,
      planId: plan?.planId ?? null,
      line: `${planLine} · ${t.visitOn(w ? `${w.day} · ${w.time}` : t.notBooked)}`,
      fresh: plan ? daysBetween(plan.finalOn, home.today) <= UPDATE_DAYS : false,
    };
  });
}
