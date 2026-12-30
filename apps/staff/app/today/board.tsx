// DASH-01 to DASH-03, D-173: the numbers on the office's Today. One answer from
// the API holds them all; a card shows only when the reader's roles open it.
import Link from "next/link";
import { BOARD_NOW_BARS, BOARD_NOW_MINUTES, BOARD_WAIT_LONG, type BoardRange, type LocalTime, type TodayBoard } from "@tendline/contracts";
import { BoardBar, BoardBarRow, BoardCard, BoardCell, BoardColumns, BoardEmpty, BoardFigure, BoardGrid, BoardHero, BoardMark, BoardNowBars, BoardRest, BoardRow, BoardRows, BoardSteps, BoardTodo, BusyCard, heroData, MonthCard, type TodoItem } from "@tendline/ui/today-board";
import { PersonAvatar } from "@/components/person-avatar";
import { todoAll } from "@/components/home-parts";
import { api } from "@/lib/api";
import { clientLabel } from "@/lib/clients";
import { getWords } from "@/lib/lang";

export async function getBoard(range: BoardRange): Promise<TodayBoard> {
  const res = await api(`/today/board?range=${range}`);
  if (!res.ok) throw new Error(`GET /today/board failed with ${res.status}`);
  return (await res.json()) as TodayBoard;
}

const CENTERS = 5;
/** Behind by more than this share of what is due today shows orange, so an hour or two does not. */
const SHORT_AT = 0.9;
/** An authorization that ends inside this many days shows orange. */
const ENDS_SOON = 7;
const stamp = (x: LocalTime) => `${x.day}T${x.time}`;
const firstName = (name: string) => name.split(" ")[0]!;
/** The time `minutes` before a clock time, "05:30". */
function before(time: string, minutes: number) {
  const at = (Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) - minutes + 1440) % 1440;
  return `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;
}

export interface TodayBoardProps {
  board: TodayBoard;
  todo: TodoItem[];
  urgent: number;
  expanded: boolean;
  /** CLIENT-01: whole names, or initials. */
  fullNames: boolean;
  /** The reader opens the visit list. */
  visits: boolean;
  /** The reader opens the Regional Centers. */
  centers: boolean;
  /** Who is on call now, in words; null when the reader can't see the roster. */
  onCall: string | null;
  /** What tomorrow holds, once today is over. */
  tomorrow: string | null;
}

export async function TodayNumbers({ board: b, todo, urgent, expanded, fullNames, visits, centers, onCall, tomorrow }: TodayBoardProps) {
  const { t, f } = await getWords();
  const w = t.shared.board;
  const o = w.office;
  const hours = { href: "/reports/hours" };
  const visitList = visits ? { href: "/visits/list" } : { ...hours, label: w.open.hours };
  const hero = heroData(b.trend, w, f, { hours, visits: visitList, on_time: visitList, billed: { href: "/billing" } });
  const now = b.rightNow;
  const long = b.waiting?.slice(BOARD_WAIT_LONG).reduce((n, x) => n + x, 0) ?? 0;
  const waiting = b.waiting?.reduce((n, x) => n + x, 0) ?? 0;
  const r = b.referrals;

  return (
    <BoardGrid>
      <BoardCell at={now ? "hero" : "wide"}>
        <BoardHero data={hero} words={w} link={Link} />
      </BoardCell>
      {now && (
        <BoardCell at="now">
          <BoardCard
            title={o.title}
            note={f.clock(b.now.time)}
            foot={onCall}
            all={{ href: "/visits", label: now.underWay > now.visits.length ? w.seeAll(now.underWay) : o.open }}
            link={Link}
          >
            <BoardFigure value={now.underWay}>
              {o.underWay(now.underWay)}
              <br />
              {o.ofToday(now.ofToday)}
            </BoardFigure>
            <BoardNowBars bars={now.bars} label={o.bars(f.clock(before(b.now.time, (BOARD_NOW_BARS - 1) * BOARD_NOW_MINUTES)))} from={f.clock(before(b.now.time, (BOARD_NOW_BARS - 1) * BOARD_NOW_MINUTES))} to={o.barsEnd} />
            {now.visits.length ? (
              <BoardRows>
                {now.visits.map((v) => (
                  <BoardBarRow
                    key={v.id}
                    href={`/visits/${v.id}`}
                    name={<><span className="font-semibold">{clientLabel(v.client, fullNames, true)}</span> {o.with(firstName(v.staff))}</>}
                    amount={v.left >= 0 ? o.minLeft(v.left) : o.minOver(-v.left)}
                    bar={<BoardBar thin value={v.left < 0 ? v.booked : v.minutes} max={v.booked} short={v.left < 0} label={v.left >= 0 ? o.minLeft(v.left) : o.minOver(-v.left)} />}
                    link={Link}
                  />
                ))}
              </BoardRows>
            ) : (
              <BoardEmpty>{tomorrow ?? o.noneNow}</BoardEmpty>
            )}
          </BoardCard>
        </BoardCell>
      )}
      <BoardCell at="todo">
        <BoardTodo items={todo} urgent={urgent} allHref={todoAll("/today")} expanded={expanded} words={w} home={t.shared.home} link={Link} />
      </BoardCell>
      <BoardCell at={now ? "month" : "monthAlone"}>
        <MonthCard month={b.month} words={w} f={f} href="/reports/hours" link={Link} />
      </BoardCell>

      <BoardRest>
        <BusyCard busy={b.busy} title={o.busyTitle} low={o.busyLow} high={(n) => o.busyHigh(f.number(n))} most={(day, time, n) => o.busyMost(day, time, f.number(n))} words={w} f={f} href={visits ? "/visits" : hours.href} link={Link} />
        <BoardCard title={o.centers} foot={b.centers.length ? w.byToday : null} all={centers ? { href: "/regional-centers", label: o.openCenters } : { ...hours, label: w.open.hours }} link={Link}>
          {b.centers.length ? (
            <ul className="flex flex-col gap-3.5">
              {b.centers.slice(0, CENTERS).map((c) => {
                const said = w.ofHours(f.number(c.done), f.number(c.authorized));
                return <BoardBarRow key={c.id} href={centers ? `/regional-centers/${c.id}` : null} name={c.name} amount={said} bar={<BoardBar value={c.done} max={c.authorized} mark={c.byToday} short={c.done < c.byToday * SHORT_AT} label={`${c.name}: ${said}`} />} link={Link} />;
              })}
            </ul>
          ) : (
            <BoardEmpty>{o.noCenters}</BoardEmpty>
          )}
        </BoardCard>
        {b.waiting && (
          <BoardCard title={o.waiting} count={waiting} foot={waiting ? (long ? o.waited(long) : o.noneLong) : null} all={{ href: "/visits/list?view=review&month=all", label: o.review }} link={Link}>
            {waiting ? (
              <BoardColumns label={o.waitingBars(waiting)} columns={b.waiting.map((n, i) => ({ key: String(i), label: o.ages[i]!, value: n, text: String(n), long: i >= BOARD_WAIT_LONG }))} />
            ) : (
              <BoardEmpty>{o.noneWait}</BoardEmpty>
            )}
          </BoardCard>
        )}
        {b.ending && (
          <BoardCard title={o.ending} count={b.ending.total} all={{ href: "/authorizations", label: o.openEnding }} link={Link}>
            {b.ending.items.length ? (
              <BoardRows>
                {b.ending.items.map((a) => (
                  <BoardRow
                    key={a.id}
                    href={`/authorizations/${a.id}`}
                    title={clientLabel(a.client, fullNames)}
                    lead={<PersonAvatar name={`${a.client.firstName} ${a.client.lastName}`} photoId={null} size="sm" label={false} />}
                    end={<BoardMark short={a.daysLeft <= ENDS_SOON}>{w.daysLeft(a.daysLeft)}</BoardMark>}
                    line={(a.unitsPeriod === "month" ? w.unitsLeftMonth : w.unitsLeft)(f.number(a.left), f.number(a.authorized))}
                    link={Link}
                  />
                ))}
              </BoardRows>
            ) : (
              <BoardEmpty>{o.noneEnding}</BoardEmpty>
            )}
          </BoardCard>
        )}
        {b.people && (
          <BoardCard title={o.people} all={{ href: fullNames ? "/staff" : "/directory", label: o.openTeam }} link={Link}>
            {b.people.length ? (
              <ul className="flex flex-col gap-3.5">
                {b.people.map((p) => (
                  <BoardBarRow
                    key={p.id}
                    href={fullNames ? `/staff/${p.id}` : `/reports/hours?staff=${p.id}`}
                    lead={<PersonAvatar name={p.name} photoId={p.photoId} size="sm" label={false} />}
                    name={p.name}
                    amount={w.hours(f.number(p.hours, 1))}
                    bar={<BoardBar thin value={p.hours} max={b.people![0]!.hours} label={`${p.name}: ${w.hours(f.number(p.hours, 1))}`} />}
                    link={Link}
                  />
                ))}
              </ul>
            ) : (
              <BoardEmpty>{o.noPeople}</BoardEmpty>
            )}
          </BoardCard>
        )}
        {r && (
          <BoardCard title={o.referrals} note={o.lastDays} foot={r.toAnswer && r.nextDue ? (stamp(r.nextDue) < stamp(b.now) ? o.callLate(r.toAnswer) : o.mustCall(r.toAnswer, f.dayTime(r.nextDue, b.now.day))) : o.noneToCall} all={{ href: "/referrals", label: o.openReferrals }} link={Link}>
            <BoardSteps
              steps={[
                { key: "received", label: o.received, value: r.received, tone: "one", href: "/referrals?view=all" },
                { key: "answered", label: o.answered, value: r.answered, tone: "two", href: "/referrals?view=all" },
                { key: "accepted", label: o.accepted, value: r.accepted, tone: "three", href: "/referrals?view=accepted" },
                { key: "started", label: o.started, value: r.started, tone: "four", href: "/referrals?view=accepted" },
              ]}
              link={Link}
            />
          </BoardCard>
        )}
      </BoardRest>
    </BoardGrid>
  );
}
