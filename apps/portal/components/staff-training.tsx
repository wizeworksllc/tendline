import Link from "next/link";
import { Badge, Card, CardBody, Collapse, CollapseContent, CollapseTitle, Heading, Progress, Table } from "@wizeworks/silicaui-react";
import type { HouseTrainingState, PortalHouseTraining } from "@tendline/contracts";
import { localize, type Lang, type PortalWords } from "@tendline/i18n";
import { longDay } from "@/lib/format";

/** Home shows this many courses at most; Training shows them all. */
const SUMMARY_COURSES = 3;

const STATE_COLOR: Record<HouseTrainingState, "success" | "info" | "neutral"> = { done: "success", started: "info", not_started: "neutral" };

/**
 * PORTAL-04: a house manager's view of the facility staff's training; nobody else gets it from the API.
 * Each course with how many finished, as a bar. On Training (`full`) every course, then who: under 1024 px
 * "See who" opens each person with their state and when they last signed in; from 1024 px a table, a row per
 * person, a column per course, and Last in. On Home (`summary`) up to three courses and "See staff training".
 */
export function StaffTraining({ training, lang, today, t, view }: { training: PortalHouseTraining; lang: Lang; today: string; t: PortalWords; view: "summary" | "full" }) {
  const full = view === "full";
  const courses = full ? training.courses : training.courses.slice(0, SUMMARY_COURSES);
  const headingId = `staff-training-${view}`;
  return (
    <Card id={full ? "staff" : undefined} className={full ? "card-table scroll-mt-20 lg:scroll-mt-8" : undefined}>
      <CardBody className="gap-3">
        <div className="flex flex-col gap-0.5">
          <Heading level={2} size={6} id={headingId}>{full ? t.yourStaff : t.staffTraining}</Heading>
          <p className="text-sm text-secondary">{t.staffTrainingNote}</p>
        </div>
        {courses.length === 0 ? (
          <p className="text-sm text-secondary">{t.noStaffCourses}</p>
        ) : (
          <ul aria-labelledby={headingId} className="flex flex-col gap-3">
            {courses.map((c) => {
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
        {full ? (
          training.people.length > 0 && <People training={training} lang={lang} today={today} t={t} />
        ) : (
          <Link href="/training#staff" className="link link-primary w-fit font-semibold">
            {t.seeStaffTraining}
          </Link>
        )}
      </CardBody>
    </Card>
  );
}

function People({ training, lang, today, t }: { training: PortalHouseTraining; lang: Lang; today: string; t: PortalWords }) {
  const stateOf = (p: PortalHouseTraining["people"][number], courseId: string) => p.courses.find((x) => x.courseId === courseId)?.state ?? null;
  const last = (day: string | null) => (day ? longDay(day, lang, today) : t.neverIn);
  return (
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
                {training.courses.length > 1 &&
                  training.courses.map((c) => (
                    <span key={c.id} className="flex flex-wrap items-center gap-x-2 text-sm">
                      <span className="text-secondary">{localize(c.title, lang)}:</span>
                      <StateBadge state={stateOf(p, c.id)} t={t} />
                    </span>
                  ))}
                <span className="text-sm text-secondary">{t.lastIn(last(p.lastIn))}</span>
              </li>
            ))}
          </ul>
        </CollapseContent>
      </Collapse>
      <Table size="sm" wrapperClassName="hidden lg:block">
        <caption className="sr-only">{t.yourStaff}</caption>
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
              {training.courses.map((c) => (
                <td key={c.id}>
                  <StateBadge state={stateOf(p, c.id)} t={t} />
                </td>
              ))}
              <td className="whitespace-nowrap">{last(p.lastIn)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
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
