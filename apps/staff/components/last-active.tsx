import { getWords } from "@/lib/lang";
import { readerToday, readerZone } from "@/lib/zone";
import { shiftDay } from "@/lib/visits";

/** PLAT-01, PORTAL-01: the day someone last used Tendline, on the reader's clock (D-26): Today, Yesterday or the date. */
export async function LastActive({ at }: { at: string | null }) {
  const [{ t, f }, zone, today] = await Promise.all([getWords(), readerZone(), readerToday()]);
  const w = t.settings.users;
  if (!at) return <span className="text-secondary">{w.never}</span>;
  const day = new Date(at).toLocaleDateString("en-CA", zone ? { timeZone: zone } : undefined);
  const text = day === today ? t.common.today : day === shiftDay(today, -1) ? w.yesterday : f.dateShort(day);
  return <time dateTime={at}>{text}</time>;
}
