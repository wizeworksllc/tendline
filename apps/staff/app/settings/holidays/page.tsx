import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { CalendarDays } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { StatusTabs } from "@/components/status-tabs";
import { AddHolidayDialog, CopyHolidaysDialog, EditHolidayDialog, RemoveHolidayDialog } from "./dialogs";
import { getHolidays } from "./data";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { setHolidaysLowerTargets } from "./actions";

export const metadata: Metadata = { title: "Holidays" };

/** "Mon, Jan 18": the year is on the tab. */
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const dayText = (day: string) => weekday.format(new Date(`${day}T00:00:00Z`));

/** PLAT-07: the days the agency is closed, a year at a time, and how they count. */
export default async function HolidaysPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const page = await getHolidays((await searchParams).year);
  const thisYear = Number(page.today.slice(0, 4));
  const canCopy = page.copy.some((h) => !h.skip);
  const href = (y: number) => `/settings/holidays?year=${y}`;

  return (
    <SettingsPage
      title="Holidays"
      description="Days the agency is closed. The referral clock skips them, and hour targets can drop for them."
      actions={canCopy ? <CopyHolidaysDialog page={page} /> : undefined}
    >
      <section aria-labelledby="holiday-year" className="flex flex-col gap-3">
        <h2 id="holiday-year" className="sr-only">{page.year} holidays</h2>
        <StatusTabs label="Year" tabs={page.years.map((y) => ({ label: String(y), href: href(y), current: y === page.year }))}>
          {page.year >= thisYear && <AddHolidayDialog year={page.year} />}
        </StatusTabs>
        {page.holidays.length ? (
          <Card>
            <Table wrapperClassName="@container">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col" className="hidden @2xl:table-cell">Holiday</th>
                  <th scope="col" className="hidden @2xl:table-cell">Visits that day</th>
                  <th scope="col" className="w-px"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {page.holidays.map((h) => {
                  const open = h.day > page.today;
                  const visits = h.visits ? (
                    <Link href={`/visits?day=${h.day}`} className="link link-primary">
                      {h.visits} {h.visits === 1 ? "visit" : "visits"}
                    </Link>
                  ) : (
                    <span className="text-secondary">None</span>
                  );
                  return (
                    <tr key={h.id} className={open ? undefined : "text-secondary"}>
                      <th scope="row" className="font-normal @max-2xl:w-full">
                        <span className={`whitespace-nowrap ${open ? "font-semibold" : ""}`}>{dayText(h.day)}</span>
                        {/* Narrow: the name and visits under the date. */}
                        <span className="flex flex-col @2xl:hidden">
                          <span>{h.name}</span>
                          {h.visits > 0 && <span>{visits}</span>}
                        </span>
                      </th>
                      <td className="hidden @2xl:table-cell">{h.name}</td>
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
                title={`No holidays in ${page.year}`}
                description={canCopy ? `Copy the ${page.year - 1} holidays, or add each day the agency is closed.` : "Add each day the agency is closed."}
              />
            </CardBody>
          </Card>
        )}
        {page.holidays.some((h) => h.day <= page.today) && (
          <p className="text-secondary">Holidays up to today stay as they are. The referral clock and past reports used them.</p>
        )}
      </section>

      <section aria-labelledby="holiday-rules" className="flex flex-col gap-3">
        <Heading level={2} size={4} id="holiday-rules">Rules</Heading>
        <Card>
          <CardBody>
            <RuleSwitch
              label="Lower hour targets for holidays"
              description="A holiday is not a working day, so a monthly target drops by its share of the month. Off, holidays count as working days."
              on={page.rules.holidaysLowerTargets}
              action={setHolidaysLowerTargets}
            />
          </CardBody>
        </Card>
      </section>
    </SettingsPage>
  );
}
