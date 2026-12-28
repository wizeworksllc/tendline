import Link from "next/link";
import { Heading, Stat, StatTitle, StatValue } from "@wizeworks/silicaui-react";
import type { PayChecks, PayPeriodSummary } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import { Check, CircleAlert } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { dollars } from "@/lib/format";
import { hoursText, milesText } from "@/lib/payroll";

interface Item {
  key: string;
  done: boolean;
  title: string;
  text: string;
  link?: { href: string; label: string };
}

/**
 * PAY-01 (D-108): the checks for a period that has ended, in the order they are
 * worked: visits, sessions never ended, time outside visits, time off, mileage
 * rates, then late lines. A check that waits says how many and links to where
 * it is decided; one that is done shows a tick. Sessions, time off and late
 * lines show only when there are some.
 */
export function checkItems(p: PayChecks & Pick<PayPeriodSummary, "miles" | "unratedMiles"> & { late: number }, t: StaffWords): Item[] {
  const w = t.office.period;
  const c = w.checks;
  const items: Item[] = [{ key: "visits", done: p.waiting === 0, title: c.visits(p.waiting), text: c.visitsText(p.waiting), link: p.waiting ? { href: "/visits/list?view=review&month=all", label: w.goApprovals } : undefined }];
  if (p.openSessions) items.push({ key: "sessions", done: false, title: c.sessions(p.openSessions), text: c.sessionsText });
  items.push({ key: "time", done: p.waitingTime === 0, title: c.time(p.waitingTime), text: c.timeText(p.waitingTime), link: p.waitingTime ? { href: "/time?tab=approve", label: w.goTime } : undefined });
  if (p.waitingTimeOff) items.push({ key: "time-off", done: false, title: c.timeOff(p.waitingTimeOff), text: c.timeOffText, link: { href: "/time-off?view=requests", label: w.goTimeOff } });
  items.push(
    p.unratedMiles > 0
      ? { key: "rates", done: false, title: w.unratedTitle(milesText(p.unratedMiles)), text: w.unratedText, link: { href: "/settings/mileage", label: w.setRate } }
      : { key: "rates", done: true, title: c.rated, text: c.ratedText(milesText(p.miles)) },
  );
  if (p.late) items.push({ key: "late", done: true, title: c.late(p.late), text: c.lateText });
  return items;
}

/** "Before you export": each check on its own row, its link at the end of the row, or under the words in a narrow card. */
export function PayChecklist({ items, t, id, level }: { items: Item[]; t: StaffWords; id: string; level: 2 | 3 }) {
  return (
    <section aria-labelledby={id} className="@container flex flex-col">
      <Heading level={level} size={5} id={id}>{t.office.period.checks.title}</Heading>
      <ul className="mt-1 flex flex-col">
        {items.map((x) => (
          <li key={x.key} className="flex gap-3 border-t border-base-200 py-2.5">
            <span
              className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full ${x.done ? "bg-success/15 text-success" : "bg-warning/20 text-base-content"} [&>svg]:size-4`}
            >
              {x.done ? <Check aria-hidden /> : <CircleAlert aria-hidden />}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5 @2xl:flex-row @2xl:items-center @2xl:gap-4">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold">{x.title}</span>
                <span className="text-sm text-secondary">{x.text}</span>
              </span>
              {x.link && (
                <Link href={x.link.href} className="link link-primary self-start text-sm font-semibold @2xl:self-center">
                  {x.link.label}
                </Link>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The period to review in six numbers, on the Payroll home and on its own page. */
export function PeriodStats({ p, label, t }: { p: PayPeriodSummary; label: string; t: StaffWords }) {
  const w = t.office.payroll;
  const numbers: [string, string | number][] = [
    [w.staff, p.staff],
    [w.visits, p.visits],
    [t.office.period.sessionsHead, p.sessions],
    [w.hours, hoursText(p.hours)],
    [w.miles, milesText(p.miles)],
    [w.mileage, dollars(p.mileageCents)],
  ];
  return (
    <StatStrip label={label}>
      {numbers.map(([title, value]) => (
        <Stat key={title}>
          <StatTitle>{title}</StatTitle>
          <StatValue className="tabular-nums">{value}</StatValue>
        </Stat>
      ))}
    </StatStrip>
  );
}
