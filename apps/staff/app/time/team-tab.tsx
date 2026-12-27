import { PageAlerts } from "@tendline/ui/alerts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, CardBody, EmptyState, Heading, Stat, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import type { StaffRole, TeamWeekRow } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import { StatStrip } from "@tendline/ui/stat-strip";
import { Users } from "@tendline/ui/icons";
import { ListAndPanel, SidePanel } from "@/components/list-and-panel";
import { StateLabel } from "@/components/state-label";
import { getPersonWeek, getTeamWeek, getTimeEntry } from "./data";
import { ApproveTimeButton, SendBackEntryDialog } from "./dialogs";
import { PickOne } from "./approve-tab";
import { EntryDetails, firstName, hourNumber, plusDays, Stepper, WeekDays, type Words } from "./parts";
import { TeamSelect } from "./team-select";

const OVER = 40 * 60;

type Q = { week?: string; team?: string; person?: string; open?: string };
const href = (q: Q) => {
  const s = new URLSearchParams(Object.entries({ tab: "team", ...q }).filter(([, v]) => v) as [string, string][]).toString();
  return `/time?${s}`;
};

/** A role as one word: the first of the person's roles. */
const roleOf = (roles: StaffRole[], words: Words) => (roles[0] ? words.terms.staffRole[roles[0]] : "");

/**
 * TIME-01 (D-103): the week of everyone whose time the reader approves, day by
 * day, or one person's week when `person` is chosen.
 */
export async function TeamTab({ q, words }: { q: Q; words: Words }) {
  return q.person ? <PersonWeekView q={q} words={words} /> : <TeamTable q={q} words={words} />;
}

async function TeamTable({ q, words }: { q: Q; words: Words }) {
  const { lang, f } = words;
  const o = hoursWords(lang).office;
  const team = await getTeamWeek(q.week, q.team);
  const week = team.monday === team.current ? undefined : team.monday;
  const days = Array.from({ length: 7 }, (_, i) => plusDays(team.monday, i));
  const range = o.range(f.monthDay(team.monday), f.monthDay(days[6]!));
  const hours = (m: number) => o.hours(hourNumber(m, lang));
  const sum = (pick: (p: TeamWeekRow) => number) => team.people.reduce((n, p) => n + pick(p), 0);
  const visitMinutes = sum((p) => p.visitMinutes);
  const otherMinutes = sum((p) => p.otherMinutes);
  const cell = (m: number, off = false) => (off ? <span className="text-secondary">{o.off}</span> : m ? hourNumber(m, lang) : <span aria-label={o.noDay} className="text-secondary">·</span>);
  const today = (d: string) => (d === team.today ? "bg-primary/5" : "");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Stepper
          label={o.weekNav}
          title={team.monday === team.current ? o.thisWeekRange(range) : range}
          before={team.monday > team.first ? href({ week: plusDays(team.monday, -7), team: q.team }) : null}
          after={team.monday < team.current ? href({ week: plusDays(team.monday, 7) === team.current ? undefined : plusDays(team.monday, 7), team: q.team }) : null}
          beforeLabel={o.weekBefore}
          afterLabel={o.weekAfter}
        />
        {team.teams.length > 0 && (
          <TeamSelect
            label={o.team}
            value={q.team ?? ""}
            options={[{ value: "", label: o.everyone }, ...team.teams.map((t) => ({ value: t.id, label: o.teamOf(t.name) }))]}
            base={href({ week })}
          />
        )}
      </div>
      <StatStrip label={range}>
        <Stat>
          <StatTitle>{o.people}</StatTitle>
          <StatValue className="tabular-nums">{team.people.length}</StatValue>
        </Stat>
        <Stat>
          <StatTitle>{o.visitTime}</StatTitle>
          <StatValue className="tabular-nums">{hours(visitMinutes)}</StatValue>
        </Stat>
        <Stat>
          <StatTitle>{o.otherTime}</StatTitle>
          <StatValue className="tabular-nums">{hours(otherMinutes)}</StatValue>
        </Stat>
        <Stat>
          <StatTitle>{o.total}</StatTitle>
          <StatValue className="tabular-nums">{hours(visitMinutes + otherMinutes)}</StatValue>
        </Stat>
      </StatStrip>
      {team.people.length ? (
        <Card className="overflow-hidden">
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{o.person}</th>
                {days.map((d) => (
                  <th key={d} scope="col" className={`text-end whitespace-nowrap ${today(d)} ${d === team.today ? "text-primary" : ""}`}>
                    {`${f.weekday(d).slice(0, 3)} ${Number(d.slice(8))}`}
                  </th>
                ))}
                <th scope="col" className="text-end">{o.visits}</th>
                <th scope="col" className="text-end">{o.other}</th>
                <th scope="col" className="text-end">{o.total}</th>
              </tr>
            </thead>
            <tbody>
              {team.people.map((p) => {
                const total = p.visitMinutes + p.otherMinutes;
                return (
                  <tr key={p.id} className="row-link-host">
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        <Link href={href({ person: p.id, week })} className="row-link font-semibold whitespace-nowrap">{p.name}</Link>
                        <span className="text-sm whitespace-nowrap text-secondary max-xl:hidden">{o.roleLine(roleOf(p.roles, words), p.supervisor?.name ?? null)}</span>
                        {(p.waiting > 0 || p.sentBack > 0 || total > OVER) && (
                          <span className="flex flex-wrap gap-1.5 pt-1">
                            {p.waiting > 0 && <StateLabel text={o.waitingN(p.waiting)} tone="waiting" size="sm" />}
                            {p.sentBack > 0 && <StateLabel text={o.sentBackN(p.sentBack)} tone="warning" size="sm" />}
                            {total > OVER && <Badge color="info" variant="soft" size="sm" className="whitespace-nowrap">{o.over40}</Badge>}
                          </span>
                        )}
                      </span>
                    </th>
                    {p.days.map((d, i) => (
                      <td key={days[i]} data-label={f.label(f.weekday(days[i]!))} className={`text-end tabular-nums ${today(days[i]!)}`}>{cell(d.minutes, d.off && !d.minutes)}</td>
                    ))}
                    <td data-label={o.visits} className="text-end tabular-nums">{cell(p.visitMinutes)}</td>
                    <td data-label={o.other} className="text-end tabular-nums">{cell(p.otherMinutes)}</td>
                    <td data-label={o.total} className="text-end font-semibold tabular-nums whitespace-nowrap">{hours(total)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-base-200">
                <th scope="row">{o.everyone}</th>
                {days.map((d, i) => (
                  <td key={d} data-label={f.label(f.weekday(d))} className="text-end font-semibold tabular-nums">{cell(sum((p) => p.days[i]!.minutes))}</td>
                ))}
                <td data-label={o.visits} className="text-end font-semibold tabular-nums">{cell(visitMinutes)}</td>
                <td data-label={o.other} className="text-end font-semibold tabular-nums">{cell(otherMinutes)}</td>
                <td data-label={o.total} className="text-end font-semibold tabular-nums whitespace-nowrap">{hours(visitMinutes + otherMinutes)}</td>
              </tr>
            </tfoot>
          </Table>
        </Card>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<Users aria-hidden />} title={o.noHours} description={o.noHoursText} />
          </CardBody>
        </Card>
      )}
      <p className="text-sm text-secondary">{o.teamKey}</p>
    </div>
  );
}

async function PersonWeekView({ q, words }: { q: Q; words: Words }) {
  const { lang, f } = words;
  const o = hoursWords(lang).office;
  const data = await getPersonWeek(q.person!, q.week);
  if (!data) notFound();
  const { person, week } = data;
  const weekParam = week.monday === week.current ? undefined : week.monday;
  const here = (open?: string) => href({ person: person.id, week: weekParam, open });
  const opened = q.open ? week.entries.find((e) => e.id === q.open) : undefined;
  const detail = opened ? await getTimeEntry(opened.id) : null;
  const range = o.range(f.monthDay(week.monday), f.monthDay(plusDays(week.monday, 6)));
  const hours = (m: number) => o.hours(hourNumber(m, lang));
  const back = week.entries.filter((e) => e.status === "sent_back");
  const first = firstName(person.name);
  const role = person.roles[0] ? words.terms.staffRole[person.roles[0]] : "";

  const list = (
    <>
      <nav aria-label={o.breadcrumb} className="text-sm">
        <Link href={href({ week: weekParam, team: q.team })} className="link link-primary">{o.tabTeam}</Link>
        <span aria-hidden className="px-1.5 text-secondary">/</span>
        <span aria-current="page">{person.name}</span>
      </nav>
      <div className="flex flex-col gap-1">
        <Heading level={2} size={3}>{person.name}</Heading>
        <p className="text-secondary">{o.personLine(role, person.supervisor?.name ?? null)}</p>
      </div>
      <Stepper
        label={o.weekNav}
        title={week.monday === week.current ? o.thisWeekRange(range) : range}
        before={week.monday > week.first ? href({ person: person.id, week: plusDays(week.monday, -7) }) : null}
        after={week.monday < week.current ? href({ person: person.id, week: plusDays(week.monday, 7) === week.current ? undefined : plusDays(week.monday, 7) }) : null}
        beforeLabel={o.weekBefore}
        afterLabel={o.weekAfter}
      />
      <StatStrip label={range}>
        <Stat>
          <StatTitle>{o.visitTime}</StatTitle>
          <StatValue className="tabular-nums">{hours(week.visitMinutes)}</StatValue>
        </Stat>
        <Stat>
          <StatTitle>{o.otherTime}</StatTitle>
          <StatValue className="tabular-nums">{hours(week.otherMinutes)}</StatValue>
        </Stat>
        <Stat>
          <StatTitle>{o.total}</StatTitle>
          <StatValue className="tabular-nums">{hours(week.visitMinutes + week.otherMinutes)}</StatValue>
        </Stat>
      </StatStrip>
      {back.length > 0 && (
        <PageAlerts
          name="time-team"
          groups={[
            {
              key: "back",
              tone: "warning",
              ids: back.map((e) => e.id),
              items: [{ id: back[0]!.id, title: person.name, text: o.sentBackBar(back[0]!.decided?.by?.name ?? null, back.length, first) }],
            },
          ]}
        />
      )}
      <WeekDays week={week} today={data.today} shown={opened?.id ?? null} open={here} words={words} />
    </>
  );
  if (!week.visits.length && !week.entries.length) return <div className="flex flex-col gap-4">{list}</div>;

  const e = detail?.entry;
  return (
    <ListAndPanel
      chosen={!!e}
      labelledBy="entry-title"
      list={list}
      panel={
        e && detail ? (
          <SidePanel
            key={e.id}
            back={here()}
            backLabel={o.back}
            footer={
              !e.paid && e.status !== "sent_back" ? (
                <>
                  {e.status === "submitted" && <ApproveTimeButton id={e.id} panel />}
                  <SendBackEntryDialog entry={e} />
                </>
              ) : undefined
            }
          >
            <EntryDetails entry={e} supervisor={detail.supervisor?.name ?? null} day={{ visits: detail.visits, entries: detail.entries }} weekHref={null} words={words} />
          </SidePanel>
        ) : (
          <PickOne title={o.pickOne} text={o.pickOneText} />
        )
      }
    />
  );
}

