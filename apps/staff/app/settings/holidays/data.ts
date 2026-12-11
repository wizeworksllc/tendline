import type { HolidaysPage } from "@tendline/contracts";
import { api } from "@/lib/api";

/** One year of the agency's holidays, the copy preview and the rules. With no year, the API picks the one to plan. */
export async function getHolidays(year?: string): Promise<HolidaysPage> {
  const res = await api(`/settings/holidays${year && /^\d{4}$/.test(year) ? `?year=${year}` : ""}`);
  if (!res.ok) throw new Error(`GET /settings/holidays failed with ${res.status}`);
  return (await res.json()) as HolidaysPage;
}
