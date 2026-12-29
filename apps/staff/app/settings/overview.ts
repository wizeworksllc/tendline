import type {
  CalendarSyncSettings,
  DomainsPage,
  ReportAlertSettings,
  SupervisionSettings,
} from "@tendline/contracts";
import { LOCALES } from "@tendline/i18n";
import { api } from "@/lib/api";
import { perMileDollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { tenths } from "@/lib/reports";
import type { SettingsGroup, SettingsSlug } from "@/lib/settings-nav";
import { getSteps } from "@/app/staff/data";
import { incidentKinds } from "@/app/incidents/data";
import { getGeneral } from "./general/data";
import { getHolidays } from "./holidays/data";
import { getMileage } from "./mileage/data";
import { getNoteTemplates } from "./note-templates/data";
import { getServiceLogTemplates } from "./service-log-templates/data";
import { getPayrollFile } from "./payroll-file/data";
import { getPlanTemplates } from "./plan-templates/data";
import { getRetention } from "./record-retention/data";
import { getTimeKinds } from "./time-kinds/data";
import { getTimeOffKinds } from "./time-off-kinds/data";
import { getPeople } from "./users/data";
import { getVerification } from "./visit-verification/data";

/** One page on the Settings home: what it is set to now, and a short badge when it needs a look. */
export interface HomeRow {
  slug: SettingsSlug;
  label: string;
  now: string;
  /** The page's words for the search: its summary and more words. */
  words: string;
  badge: string | null;
}

/** One line in "Needs a look". */
export interface Attention {
  slug: SettingsSlug;
  label: string;
  text: string;
  act: string;
}

export interface SettingsHome {
  groups: { id: string; name: string; rows: HomeRow[] }[];
  attention: Attention[];
}

/** A page's own data, or null when it could not load: the home then says what the page is for. */
async function maybe<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch { // slop-ok: one page that cannot load leaves the rest of the home whole; its row falls back to what it is for.
    return null;
  }
}

async function json<T>(path: string): Promise<T> {
  const res = await api(path);
  if (!res.ok) throw new Error(`GET ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

/**
 * D-104: the Settings home. Each page the person may open, with what it is set
 * to now, read from the page's own data; and what needs a look. Only the pages
 * in these groups are read, so a role sees nothing it could not open.
 */
export async function settingsHome(groups: SettingsGroup[]): Promise<SettingsHome> {
  const { lang, t, f } = await getWords();
  const w = t.shared.settingsNav;
  const n = w.now;
  const a = w.attention;
  const open = new Set(groups.flatMap((g) => g.entries.map((e) => e.slug)));
  const when = <T>(slug: SettingsSlug, load: () => Promise<T>) => (open.has(slug) ? maybe(load) : Promise.resolve(null));

  const [general, domains, people, steps, calendar, holidays, mileage, payroll, timeKinds, offKinds, logs, notes, plans, verification, alerts, supervision, kinds, retention] =
    await Promise.all([
      when("general", getGeneral),
      when("domains", () => json<DomainsPage>("/settings/domains")),
      when("users", getPeople),
      when("onboarding", getSteps),
      when("calendar-sync", () => json<CalendarSyncSettings>("/settings/calendar-sync")),
      when("holidays", () => getHolidays()),
      when("mileage", getMileage),
      when("payroll-file", getPayrollFile),
      when("time-kinds", getTimeKinds),
      when("time-off-kinds", getTimeOffKinds),
      when("service-log-templates", getServiceLogTemplates),
      when("note-templates", getNoteTemplates),
      when("plan-templates", getPlanTemplates),
      when("visit-verification", getVerification),
      when("report-deadlines", () => json<ReportAlertSettings>("/settings/report-alerts")),
      when("supervision", () => json<SupervisionSettings>("/settings/supervision")),
      when("incident-kinds", incidentKinds),
      when("record-retention", getRetention),
    ]);

  const now: Partial<Record<SettingsSlug, string>> = {};
  const badge: Partial<Record<SettingsSlug, string>> = {};
  const attention: Attention[] = [];
  const flag = (slug: SettingsSlug, text: string, act: string, short: string) => {
    attention.push({ slug, label: w.pages[slug].label, text, act });
    badge[slug] = short;
  };
  const list = new Intl.ListFormat(LOCALES[lang], { type: "conjunction" });

  if (general) {
    const city = general.timeZone.split("/").pop()?.replaceAll("_", " ") ?? general.timeZone;
    now.general = n.general(city, general.profile.legalName);
  }
  if (domains) {
    const waiting = domains.domains.filter((d) => d.state !== "connected");
    now.domains = n.domains(domains.domains.length - waiting.length, waiting.length);
    const first = waiting[0];
    if (first) flag("domains", first.state === "wrong" ? a.domainWrong(first.host) : a.domainWaiting(first.host), a.domainAct, a.domainBadge);
  }
  if (people) now.users = n.users(people.counts.active);
  if (steps) now.onboarding = n.onboarding(steps.onboarding.length, steps.offboarding.length);
  if (calendar) now["calendar-sync"] = calendar.enabled ? n.calendarSync(calendar.connected) : n.calendarSyncOff;
  if (holidays) {
    now.holidays = n.holidays(holidays.holidays.length, holidays.year);
    // From October on, on the agency's calendar, next year's days should be in.
    const next = Number(holidays.today.slice(5, 7)) >= 10 ? await maybe(() => getHolidays(String(holidays.year + 1))) : null;
    if (next && next.holidays.length === 0) flag("holidays", a.holidays(holidays.year + 1), a.holidaysAct, a.holidaysBadge);
  }
  if (mileage) {
    const rate = mileage.rates.find((r) => r.id === mileage.currentRateId);
    // D-175: an agency that does not pay for miles needs no rate.
    if (!mileage.rules.payMiles) now.mileage = n.mileageOff;
    else if (rate) now.mileage = n.mileage(perMileDollars(rate.rateMills), f.date(rate.effectiveFrom));
    else {
      now.mileage = n.mileageNone;
      flag("mileage", a.mileage, a.mileageAct, a.mileageBadge);
    }
  }
  if (mileage) now["consultant-app"] = n.consultantApp(mileage.rules.driveTimes, mileage.rules.payMiles);
  if (payroll) {
    now["payroll-file"] = n.payrollFile(payroll.missing.length);
    if (payroll.missing.length) flag("payroll-file", a.payroll(payroll.missing.length), a.payrollAct, a.payrollBadge);
  }
  if (timeKinds) now["time-kinds"] = n.kinds(timeKinds.filter((k) => k.active).length);
  if (offKinds) {
    const on = offKinds.filter((k) => k.active);
    now["time-off-kinds"] = n.timeOffKinds(on.length, on.filter((k) => k.paid).length);
  }
  if (logs) now["service-log-templates"] = n.logTemplates(logs.templates.filter((x) => x.version > 0).length);
  if (notes) now["note-templates"] = n.templates(notes.templates.length);
  if (plans) now["plan-templates"] = n.plans(plans.templates.length);
  if (verification) now["visit-verification"] = n.verification(verification.rules.checkInRadiusMeters);
  if (alerts) now["report-deadlines"] = n.reportDeadlines(list.format([...alerts.fixed, ...alerts.extra].sort((x, y) => y - x).map(String)));
  if (supervision) now.supervision = n.supervision(tenths(supervision.percent), supervision.meetings);
  if (kinds) now["incident-kinds"] = n.kinds(kinds.filter((k) => k.active).length);
  if (retention) {
    now["record-retention"] = n.retention(retention.rules.years, retention.held.length);
    if (retention.due.length) flag("record-retention", a.retention(retention.due.length), a.retentionAct, a.retentionBadge);
  }

  return {
    groups: groups.map((g) => ({
      id: g.id,
      name: w.groups[g.id],
      rows: g.entries.map((e) => {
        const page = w.pages[e.slug];
        return { slug: e.slug, label: page.label, now: now[e.slug] ?? page.summary, words: [page.summary, w.find[e.slug] ?? "", w.groups[g.id]].join(" "), badge: badge[e.slug] ?? null };
      }),
    })),
    attention,
  };
}
