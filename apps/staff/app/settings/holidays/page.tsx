import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { CalendarDays } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { StateLabel } from "@/components/state-label";
import { HOLIDAY_POLICIES, listSort, sortRows } from "@tendline/contracts";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { IndexFilters, ListRows, SortHead } from "@/components/list-parts";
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

const SORTS = ["day", "name"] as const; // slop-ok: the columns of this one table
const START = "day";

/** PLAT-07, D-159: the days the agency is closed, a year at a time, and how they count. */
export default async function HolidaysPage({ searchParams }: { searchParams: Promise<{ year?: string; policy?: string; sort?: string }> }) {
  const asked = await searchParams;
  const [page, { t, f, terms }] = await Promise.all([getHolidays(asked.year), getWords()]);
  const w = t.settings.holidays;
  const thisYear = Number(page.today.slice(0, 4));
  const canCopy = page.copy.some((h) => !h.skip);
  // With no year asked for, the page opens this year or, once its last holiday has passed, the next: so every year is written out.
  const to = (y: number) => ({ year: String(y) });
  const at = page.years.indexOf(page.year);
  const [before, after] = [page.years[at - 1], page.years[at + 1]];
  const policy = HOLIDAY_POLICIES.find((p) => p === asked.policy) ?? null;
  const rows = sortRows(policy ? page.holidays.filter((h) => h.policy === policy) : page.holidays, listSort(asked.sort, SORTS, START), { day: (h) => h.day, name: (h) => h.name });
  const columns = {
    name: { key: "name", label: w.holiday, holds: "text" },
    day: { key: "day", label: w.date, holds: "date" },
  } satisfies Record<(typeof SORTS)[number], SortColumn>;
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
        <ListSearch>
        <IndexList
          toolbar={
            <IndexFilters
              find="findHoliday"
              period={{
                label: w.year,
                value: String(page.year),
                ...(before === undefined ? {} : { before: to(before) }),
                ...(after === undefined ? {} : { after: to(after) }),
                choices: page.years.map((y) => ({ label: String(y), changes: to(y), on: y === page.year })),
                ...(asked.year ? { reset: { year: "" } } : {}),
              }}
              // With crisis visits off, every holiday is closed, so there is nothing to choose between.
              filters={page.rules.holidayCrisisVisits ? [{ key: "policy", label: w.booking, icon: "status", options: [{ value: "", label: w.all, count: page.holidays.length }, ...HOLIDAY_POLICIES.map((p) => ({ value: p, label: terms.holidayPolicy[p], count: page.holidays.filter((h) => h.policy === p).length }))] }] : []}
              sorts={{ columns: Object.values(columns), start: START }}
            />
          }
        >
        {page.holidays.length ? (
          <ListRows
            rows={rows.map((h) => ({ id: h.id, text: h.name }))}
            empty={<Card><CardBody><EmptyState size="sm" icon={<CalendarDays aria-hidden />} title={w.noMatch} description={w.noMatchText} /></CardBody></Card>}
          >
          <Card>
            <Table size="sm" stack="2xl">
              <thead>
                <tr>
                  <SortHead column={columns.name} start={START} />
                  <SortHead column={columns.day} start={START} />
                  <th scope="col">{w.booking}</th>
                  <th scope="col">{w.visitsThatDay}</th>
                  <th scope="col" className="w-px"><span className="sr-only">{t.settings.actions}</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((h) => {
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
                    <RowShown key={h.id} id={h.id}>
                    <tr className={open ? "row-link-host" : "text-secondary"}>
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
              <EmptyState
                size="sm"
                icon={<CalendarDays aria-hidden />}
                title={w.noHolidays(page.year)}
                description={canCopy ? w.copyOrAdd(page.year - 1) : w.addEach}
              />
            </CardBody>
          </Card>
        )}
        </IndexList>
        </ListSearch>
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
