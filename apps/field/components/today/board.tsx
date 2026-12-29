// VISIT-01, D-173: the numbers on the consultant's Today: the same page as the
// office's, with the person's own work. Hours, units and miles, never money.
import Link from "next/link";
import { type BoardRange, type MyBoard, type MyDay } from "@tendline/contracts";
import { goalValue } from "@tendline/ui/goal-value";
import { BoardBar, BoardBarRow, BoardCard, BoardCell, BoardColumns, BoardEmpty, BoardGrid, BoardHero, BoardMark, BoardRest, BoardRow, BoardRows, BoardSpark, BoardSteps, BusyCard, heroData, MonthCard } from "@tendline/ui/today-board";
import { PersonAvatar } from "@/components/person-avatar";
import { clientName, shortName } from "@/lib/format";
import { read } from "@/lib/read";
import { usageListHref } from "@/lib/usage";
import { visitsHref } from "@/lib/visits";
import type { Words } from "./next-card";

export const getBoard = (range: BoardRange) => read<MyBoard>(`/me/board?range=${range}`);

const PEOPLE = 4;
/** Behind by more than this share of what is due today shows orange, so an hour or two does not. */
const SHORT_AT = 0.9;
/** Less than this share of the units left shows orange. */
const LOW_SHARE = 0.2;

export function TodayNumbers({ board: b, next, todo, shift, words }: { board: MyBoard; next: React.ReactNode; todo: React.ReactNode; shift: MyDay["onCall"]; words: Words }) {
  const { t, f, terms } = words;
  const w = t.board;
  const m = w.mine;
  const hero = heroData(b.trend, w, f, { hours: { href: "/time" }, visits: { href: visitsHref("all") }, on_time: { href: visitsHref("review") }, miles: { href: "/time/mileage" } });
  const waits = b.logs.toFinish + b.logs.sentBack;
  const booked = b.week.reduce((n, d) => n + d.booked, 0);
  const done = b.week.reduce((n, d) => n + d.done, 0);

  return (
    <BoardGrid>
      <BoardCell at="hero">
        <BoardHero data={hero} words={w} link={Link} />
      </BoardCell>
      <BoardCell at="now">{next}</BoardCell>
      <BoardCell at="todo">{todo}</BoardCell>
      <BoardCell at="month">
        <MonthCard month={b.month} words={w} f={f} href="/time" link={Link} />
      </BoardCell>

      <BoardRest>
        <BusyCard busy={b.busy} title={m.busyTitle} low={m.busyLow} high={() => m.busyHigh} most={(day, time, n) => m.busyMost(day, time, n, b.busy.weeks)} words={w} f={f} href="/visits/month" link={Link} />
        <BoardCard title={m.people} note={b.people.length > 1 ? m.peopleNote : undefined} foot={b.people.length ? w.byToday : null} all={{ href: usageListHref(undefined), label: b.people.length > PEOPLE ? w.seeAll(b.people.length) : w.month.open }} link={Link}>
          {b.people.length ? (
            <ul className="flex flex-col gap-3.5">
              {b.people.slice(0, PEOPLE).map((p) => {
                const said = w.ofHours(f.number(p.done, 1), f.number(p.authorized, 1));
                return <BoardBarRow key={p.id} href={`/individuals/${p.id}`} name={shortName(p.name)} amount={said} bar={<BoardBar value={p.done} max={p.authorized} mark={p.byToday} short={p.done < p.byToday * SHORT_AT} label={`${shortName(p.name)}: ${said}`} />} link={Link} />;
              })}
            </ul>
          ) : (
            <BoardEmpty>{m.noPeople}</BoardEmpty>
          )}
        </BoardCard>
        <BoardCard
          title={m.week}
          note={m.weekBooked(f.number(booked, 1))}
          foot={shift ? (shift.now ? m.onCallNow(f.when(shift.end, b.now.day)) : m.onCall(f.dayTime(shift.start, b.now.day), shift.end.day === shift.start.day ? f.clock(shift.end.time) : f.dayTime(shift.end, b.now.day))) : null}
          all={{ href: "/visits/week", label: m.openWeek }}
          link={Link}
        >
          <BoardColumns
            label={m.weekBars(f.number(done, 1), f.number(booked, 1))}
            columns={b.week.map((d) => ({ key: d.day, label: f.label(f.weekday(d.day)), value: d.booked, text: d.booked ? f.number(d.booked, 1) : m.off, done: d.done, strong: d.day === b.now.day }))}
          />
        </BoardCard>
        <BoardCard title={m.units} note={b.units.items.length > 1 ? m.unitsNote : undefined} all={{ href: usageListHref(undefined), label: b.units.total > b.units.items.length ? w.seeAll(b.units.total) : w.month.open }} link={Link}>
          {b.units.items.length ? (
            <BoardRows>
              {b.units.items.map((a) => (
                <BoardRow
                  key={a.id}
                  href={`/individuals/${a.client.id}`}
                  lead={<PersonAvatar name={`${a.client.firstName} ${a.client.lastName}`} size="sm" label={false} />}
                  title={clientName(a.client)}
                  line={m.ends(a.daysLeft)}
                  end={<BoardMark short={a.left < a.authorized * LOW_SHARE}>{f.units(a.left, a.unit)}</BoardMark>}
                  link={Link}
                />
              ))}
            </BoardRows>
          ) : (
            <BoardEmpty>{m.noUnits}</BoardEmpty>
          )}
        </BoardCard>
        {b.goals && (
          <BoardCard title={m.goals} all={{ href: "/individuals", label: m.openGoals }} link={Link}>
            {b.goals.items.length ? (
              <BoardRows>
                {b.goals.items.map((g) => {
                  const [first, last] = [g.values[0]!, g.values.at(-1)!].map((v) => goalValue(v, g.method, terms));
                  return (
                    <BoardRow
                      key={g.id}
                      href={`/individuals/${g.client.id}/goals/${g.id}`}
                      title={g.name}
                      line={clientName(g.client)}
                      end={
                        <span className="flex items-center gap-4">
                          <BoardSpark values={g.values} label={m.goalChart(g.name, first!, last!)} />
                          <span className="min-w-10 text-end font-semibold text-base-content">{last}</span>
                        </span>
                      }
                      link={Link}
                    />
                  );
                })}
              </BoardRows>
            ) : (
              <BoardEmpty>{m.noGoals}</BoardEmpty>
            )}
          </BoardCard>
        )}
        <BoardCard title={m.logs} note={m.lastDays} foot={waits ? m.logsWait(waits) : m.logsNone} all={{ href: visitsHref("all"), label: m.openLogs }} link={Link}>
          <BoardSteps
            steps={[
              { key: "toFinish", label: m.toFinish, value: b.logs.toFinish, tone: "wait", href: visitsHref("todo") },
              { key: "sentBack", label: m.sentBack, value: b.logs.sentBack, tone: "wait", href: visitsHref("todo") },
              { key: "withOffice", label: m.withOffice, value: b.logs.withOffice, tone: "two", href: visitsHref("review") },
              { key: "approved", label: m.approved, value: b.logs.approved, tone: "three", href: visitsHref("approved") },
            ]}
            link={Link}
          />
        </BoardCard>
      </BoardRest>
    </BoardGrid>
  );
}
