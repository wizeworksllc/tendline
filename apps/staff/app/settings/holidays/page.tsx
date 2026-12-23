import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { CalendarDays } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { StateLabel } from "@/components/state-label";
import { StatusTabs } from "@/components/status-tabs";
import { AddHolidayDialog, CopyHolidaysDialog, EditHolidayDialog, RemoveHolidayDialog } from "./dialogs";
import { getHolidays } from "./data";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { SettingsSection, SwitchCard } from "@/components/settings/section";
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
    <SettingsPage title={t.shared.settingsNav.pages.holidays.label} description={w.lede}>
      <SettingsSection
        id="holiday-year"
        title={w.yearHolidays(page.year)}
        actions={
          canCopy || page.year >= thisYear ? (
            <>
              {canCopy && <CopyHolidaysDialog page={page} />}
              {page.year >= thisYear && <AddHolidayDialog year={page.year} />}
            </>
          ) : undefined
        }
      >
        <StatusTabs label={w.year} tabs={page.years.map((y) => ({ label: String(y), href: href(y), current: y === page.year }))} />
        {page.holidays.length ? (
          <Card>
            <Table size="sm" stack="2xl">
              <thead>
                <tr>
                  <th scope="col">{w.holiday}</th>
                  <th scope="col">{w.date}</th>
                  <th scope="col">{w.booking}</th>
                  <th scope="col">{w.visitsThatDay}</th>
                  <th scope="col" className="w-px"><span className="sr-only">{t.settings.actions}</span></th>
                </tr>
              </thead>
              <tbody>
                {page.holidays.map((h) => {
                  const open = h.day > page.today;
                  const visits = h.visits ? (
                    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Link href={`/visits?day=${h.day}`} className="link link-primary row-link-over">
                        {w.visits(h.visits)}
                      </Link>
                      {open && h.notAllowed > 0 && <StateLabel text={w.notAllowed(h.notAllowed)} tone="warning" />}
                    </span>
                  ) : (
                    <span className="text-secondary">{t.common.none}</span>
                  );
                  return (
                    <tr key={h.id} className={open ? "row-link-host" : "text-secondary"}>
                      <th scope="row" className={open ? "font-semibold" : "font-normal"}>
                        {open ? <EditHolidayDialog holiday={h} year={page.year} /> : h.name}
                      </th>
                      <td data-label={w.date} className="whitespace-nowrap tabular-nums">{f.shortDay(h.day)}</td>
                      <td data-label={w.booking} className="whitespace-nowrap">{policyOf(h)}</td>
                      <td data-label={w.visitsThatDay}>{visits}</td>
                      <td className="w-px whitespace-nowrap text-end">
                        {open && <RemoveHolidayDialog holiday={h} />}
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
      </SettingsSection>

      <SettingsSection id="holiday-rules" title={t.settings.rules}>
        <SwitchCard>
          <RuleSwitch label={w.crisisVisits} description={w.crisisVisitsText} on={page.rules.holidayCrisisVisits} action={setHolidayCrisisVisits} />
          <RuleSwitch label={w.lowerTargets} description={w.lowerTargetsText} on={page.rules.holidaysLowerTargets} action={setHolidaysLowerTargets} />
        </SwitchCard>
      </SettingsSection>
    </SettingsPage>
  );
}
