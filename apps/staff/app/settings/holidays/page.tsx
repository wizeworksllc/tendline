import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { CalendarDays } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { StateLabel } from "@/components/state-label";
import { StatusTabs } from "@/components/status-tabs";
import { AddHolidayDialog, CopyHolidaysDialog, EditHolidayDialog, RemoveHolidayDialog } from "./dialogs";
import { getHolidays } from "./data";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { setHolidayCrisisVisits, setHolidaysLowerTargets } from "./actions";
import { getWords } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.holidays.label };
}

/** PLAT-07: the days the agency is closed, a year at a time, and how they count. */
export default async function HolidaysPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const [page, { t, f, terms }] = await Promise.all([getHolidays((await searchParams).year), getWords()]);
  const w = t.settings.holidays;
  const thisYear = Number(page.today.slice(0, 4));
  const canCopy = page.copy.some((h) => !h.skip);
  const href = (y: number) => `/settings/holidays?year=${y}`;
  // PLAT-07: with crisis visits off, every holiday is closed whatever its own setting.
  const policyOf = (h: (typeof page.holidays)[number]) => terms.holidayPolicy[page.rules.holidayCrisisVisits ? h.policy : "closed"];

  return (
    <SettingsPage
      title={t.shared.settingsNav.pages.holidays.label}
      description={w.lede}
      actions={canCopy ? <CopyHolidaysDialog page={page} /> : undefined}
    >
      <section aria-labelledby="holiday-year" className="flex flex-col gap-3">
        <h2 id="holiday-year" className="sr-only">{w.yearHolidays(page.year)}</h2>
        <StatusTabs label={w.year} tabs={page.years.map((y) => ({ label: String(y), href: href(y), current: y === page.year }))}>
          {page.year >= thisYear && <AddHolidayDialog year={page.year} />}
        </StatusTabs>
        {page.holidays.length ? (
          <Card>
            <Table wrapperClassName="@container">
              <thead>
                <tr>
                  <th scope="col">{w.date}</th>
                  <th scope="col" className="hidden @2xl:table-cell">{w.holiday}</th>
                  <th scope="col" className="hidden @2xl:table-cell">{w.booking}</th>
                  <th scope="col" className="hidden @2xl:table-cell">{w.visitsThatDay}</th>
                  <th scope="col" className="w-px"><span className="sr-only">{t.settings.actions}</span></th>
                </tr>
              </thead>
              <tbody>
                {page.holidays.map((h) => {
                  const open = h.day > page.today;
                  const visits = h.visits ? (
                    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Link href={`/visits?day=${h.day}`} className="link link-primary">
                        {w.visits(h.visits)}
                      </Link>
                      {open && h.notAllowed > 0 && <StateLabel text={w.notAllowed(h.notAllowed)} tone="warning" />}
                    </span>
                  ) : (
                    <span className="text-secondary">{t.common.none}</span>
                  );
                  return (
                    <tr key={h.id} className={open ? undefined : "text-secondary"}>
                      <th scope="row" className="font-normal @max-2xl:w-full">
                        <span className={`whitespace-nowrap ${open ? "font-semibold" : ""}`}>{f.shortDay(h.day)}</span>
                        {/* Narrow: the name and visits under the date. */}
                        <span className="flex flex-col @2xl:hidden">
                          <span>{h.name}</span>
                          <span className="text-secondary">{policyOf(h)}</span>
                          {h.visits > 0 && <span>{visits}</span>}
                        </span>
                      </th>
                      <td className="hidden @2xl:table-cell">{h.name}</td>
                      <td className="hidden whitespace-nowrap @2xl:table-cell">{policyOf(h)}</td>
                      <td className="hidden @2xl:table-cell">{visits}</td>
                      <td className="w-px whitespace-nowrap text-end">
                        {open && (
                          <span className="inline-flex gap-1">
                            <EditHolidayDialog holiday={h} year={page.year} />
                            <RemoveHolidayDialog holiday={h} />
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState
                size="sm"
                icon={<CalendarDays aria-hidden />}
                title={w.noHolidays(page.year)}
                description={canCopy ? w.copyOrAdd(page.year - 1) : w.addEach}
              />
            </CardBody>
          </Card>
        )}
        {page.holidays.length > 0 && !page.rules.holidayCrisisVisits && <p className="max-w-prose text-secondary">{w.allClosed}</p>}
        {page.holidays.some((h) => h.day <= page.today) && (
          <p className="text-secondary">{w.pastKept}</p>
        )}
      </section>

      <section aria-labelledby="holiday-rules" className="flex flex-col gap-3">
        <Heading level={2} size={4} id="holiday-rules">{t.settings.rules}</Heading>
        <Card>
          <CardBody className="divide-y divide-base-300 py-1">
            <div className="py-4">
              <RuleSwitch label={w.crisisVisits} description={w.crisisVisitsText} on={page.rules.holidayCrisisVisits} action={setHolidayCrisisVisits} />
            </div>
            <div className="py-4">
              <RuleSwitch
                label={w.lowerTargets}
                description={w.lowerTargetsText}
                on={page.rules.holidaysLowerTargets}
                action={setHolidaysLowerTargets}
              />
            </div>
          </CardBody>
        </Card>
      </section>
    </SettingsPage>
  );
}
