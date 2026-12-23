import type { CompanyCalendar } from "@tendline/contracts";
import { api } from "@/lib/api";

/** CONTENT-09: one month of the company calendar ("YYYY-MM"), or this month when the month is not one. */
export async function getCalendar(month?: string): Promise<CompanyCalendar> {
  const query = month && /^\d{4}-\d{2}$/.test(month) ? `?month=${month}` : "";
  const res = await api(`/calendar${query}`);
  if (!res.ok) throw new Error(`GET /calendar failed with ${res.status}`);
  return (await res.json()) as CompanyCalendar;
}

/** The calendar page for a month: the address holds the month only. */
export const monthHref = (cal: CompanyCalendar) => (cal.month === cal.today.slice(0, 7) ? "/calendar" : `/calendar?month=${cal.month}`);
