import { PageAlerts } from "@tendline/ui/alerts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, CardBody, EmptyState, Heading, Stat, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import { listSort, sortRows, TEAM_SORT_START, TEAM_WEEK_SORTS, type StaffRole, type TeamWeekRow, type TeamWeekSort } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import { StatStrip } from "@tendline/ui/stat-strip";
import { Users } from "@tendline/ui/icons";
import { IndexList, OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import type { ListTile } from "@tendline/ui/list-tiles";
import { IndexFilters, ListRows, ListTiles, SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { ListAndPanel, SidePanel } from "@/components/list-and-panel";
import { StateLabel } from "@/components/state-label";
import { getPersonWeek, getTeamWeek, getTimeEntry } from "./data";
import { ApproveTimeButton, SendBackEntryDialog } from "./dialogs";
import { PickOne } from "./approve-tab";
import { EntryDetails, firstName, hourNumber, plusDays, Stepper, WeekDays, type Words } from "./parts";
import { tabFilter, weekColumns, weekPeriod } from "./filters";

const OVER = 40 * 60;

type Q = { week?: string; team?: string; person?: string; open?: string; sort?: string };
const href = (q: Q) => {
  const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]).toString();
  return s ? `/time?${s}` : "/time";
};

/** A role as one word: the first of the person's roles. */
const roleOf = (roles: StaffRole[], words: Words) => (roles[0] ? words.terms.staffRole[roles[0]] : "");

/**
 * TIME-01 (D-103): the week of everyone whose time the reader approves, day by
 * day, or one person's week when `person` is chosen. D-159: the search bar, four tiles, and the people under them;
 * Saturday and Sunday have columns in a week someone worked or was off then.
 */
export async function TeamTab({ q, sort, waiting, words }: { q: Q; sort: string | undefined; waiting: number; words: Words }) {
  return q.person ? <PersonWeekView q={q} words={words} /> : <TeamTable q={q} sort={sort} waiting={waiting} words={words} />;
}

async function TeamTable({ q, sort, waiting, words }: { q: Q; sort: string | undefined; waiting: number; words: Words }) {
  const { lang, f } = words;
  const o = hoursWords(lang).office;
  const team = await getTeamWeek(q.week, q.team);
  const week = team.monday === team.current ? undefined : team.monday;
  const days = Array.from({ length: 7 }, (_, i) => plusDays(team.monday, i));
  const sum = (pick: (p: TeamWeekRow) => number) => team.people.reduce((n, p) => n + pick(p), 0);
  const visitMinutes = sum((p) => p.visitMinutes);
  const otherMinutes = sum((p) => p.otherMinutes);
  const cell = (m: number, off = false) => (off ? <span className="text-secondary">{o.off}</span> : m ? hourNumber(m, lang) : <span aria-label={o.noDay} className="text-secondary">·</span>);
  const today = (d: string) => (d === team.today ? "bg-primary/5" : "");
  const people = sortRows(team.people, listSort(sort, TEAM_WEEK_SORTS, TEAM_SORT_START), {
    name: (p) => p.name,
    visits: (p) => p.visitMinutes,
    other: (p) => p.otherMinutes,
    total: (p) => p.visitMinutes + p.otherMinutes,
  });
  const shown = days.map((d, i) => ({ d, i })).filter(({ i }) => i < 5 || team.people.some((p) => p.days[i]!.minutes > 0 || p.days[i]!.off));
  const columns = weekColumns(lang);
  const head = (key: TeamWeekSort, className?: string) => <SortHead column={columns[key]} start={TEAM_SORT_START} {...(className ? { className } : {})} />;
  const number = (m: number) => f.number(Math.round(m / 6) / 10, 1);
  const base = { week, team: q.team };
  const tiles: ListTile[] = [
    { key: "total", label: o.tile.total, short: o.tile.totalShort, value: number(visitMinutes + otherMinutes), sub: o.tile.people(team.people.length), tone: "main", empty: !(visitMinutes + otherMinutes), href: href(base), on: !sort },
    { key: "visits", label: o.tile.visits, short: o.tile.visitsShort, value: number(visitMinutes), sub: o.tile.visitsSub, tone: "step", empty: !visitMinutes, href: href({ ...base, sort: "-visits" }), on: sort === "-visits" },
    { key: "other", label: o.tile.other, short: o.tile.otherShort, value: number(otherMinutes), sub: o.tile.otherSub, tone: "step", empty: !otherMinutes, href: href({ ...base, sort: "-other" }), on: sort === "-other" },
    { key: "approve", label: o.tile.approve, short: o.tile.approveShort, value: waiting, sub: o.tile.approveSub(waiting), tone: "short", href: "/time?tab=approve" },
  ];

  return (
    <div className="flex flex-col gap-3">
      <IndexList
        toolbar={
          <IndexFilters
            period={weekPeriod(team, words)}
            filters={[
              tabFilter(waiting, lang),
              ...(team.teams.length ? [{ key: "team", label: o.team, icon: "staff" as const, options: [{ value: "", label: o.everyone }, ...team.teams.map((t) => ({ value: t.id, label: o.teamOf(t.name) }))] }] : []),
            ]}
            sorts={{ columns: Object.values(columns), start: TEAM_SORT_START }}
          />
        }
        numbers={<ListTiles label={o.tabTeam} tiles={tiles} />}
      >
      {people.length ? (
        <ListRows rows={people.map((p) => ({ id: p.id, text: p.name }))} empty={<Card><EmptyState size="sm" title={o.noMatch} description={o.noMatchText} /></Card>}>
        <Card>
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                {head("name")}
                {shown.map(({ d }) => (
                  <th key={d} scope="col" className={`text-end whitespace-nowrap ${today(d)} ${d === team.today ? "text-primary" : ""}`}>
                    {`${f.weekday(d).slice(0, 3)} ${Number(d.slice(8))}`}
                  </th>
                ))}
                {head("visits", "hidden text-end @6xl:table-cell")}
                {head("other", "hidden text-end @6xl:table-cell")}
                {head("total", "text-end")}
                <OpenHead label={words.t.shared.index.open} />
              </tr>
            </thead>
            <tbody>
              {people.map((p) => {
                const total = p.visitMinutes + p.otherMinutes;
                return (
                  <RowShown key={p.id} id={p.id}>
                  <tr className="row-link-host">
                    <th scope="row" className="font-normal">
                      <span className="flex items-center gap-3">
                      <PersonAvatar name={p.name} photoId={null} size="sm" label={false} className="flex-none" />
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <Link href={href({ person: p.id, week })} className="row-link font-semibold whitespace-nowrap">{p.name}</Link>
                        <span className="text-sm whitespace-nowrap text-secondary">{roleOf(p.roles, words)}</span>
                        {(p.waiting > 0 || p.sentBack > 0 || total > OVER) && (
                          <span className="flex flex-wrap gap-1.5 pt-1">
                            {p.waiting > 0 && <StateLabel text={o.waitingN(p.waiting)} tone="waiting" size="sm" />}
                            {p.sentBack > 0 && <StateLabel text={o.sentBackN(p.sentBack)} tone="warning" size="sm" />}
                            {total > OVER && <Badge color="info" variant="soft" size="sm" className="whitespace-nowrap">{o.over40}</Badge>}
                          </span>
                        )}
                      </span>
                      </span>
                    </th>
                    {shown.map(({ d, i }) => (
                      <td key={d} data-label={f.label(f.weekday(d))} className={`text-end tabular-nums ${today(d)}`}>{cell(p.days[i]!.minutes, p.days[i]!.off && !p.days[i]!.minutes)}</td>
                    ))}
                    <td data-label={o.visits} className="hidden text-end tabular-nums @6xl:table-cell">{cell(p.visitMinutes)}</td>
                    <td data-label={o.other} className="hidden text-end tabular-nums @6xl:table-cell">{cell(p.otherMinutes)}</td>
                    <td data-label={o.total} className="text-end font-semibold tabular-nums whitespace-nowrap">{hourNumber(total, lang)}</td>
                    <OpenCell />
                  </tr>
                  </RowShown>
                );
              })}
            </tbody>
          </Table>
        </Card>
        </ListRows>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<Users aria-hidden />} title={o.noHours} description={o.noHoursText} />
          </CardBody>
        </Card>
      )}
      </IndexList>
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

