import { PageNote } from "@tendline/ui/page-note";
import { AlertContent, AlertDescription, AlertTitle, Button } from "@wizeworks/silicaui-react";
import type { SupportAccess } from "@tendline/contracts";
import { leaveSupport } from "@/app/support/actions";
import { getWords } from "@/lib/lang";
import { readerZone } from "@/lib/zone";

/**
 * TEN-10, D-32: on every page while Tendline support is in the agency. Says
 * who, how much they may do, and until when, so nobody forgets they are inside
 * someone else's agency. Leave ends this session at once.
 */
export async function SupportBanner({ support }: { support: SupportAccess }) {
  const { t, f } = await getWords();
  const zone = await readerZone();
  // The end as "HH:MM" on the reader's clock (D-26), then in their language.
  const hhmm = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", ...(zone ? { timeZone: zone } : {}) }).format(
    new Date(support.endsAt),
  );
  const w = t.shared.support;
  return (
    <PageNote color="warning" className="mb-6 flex-wrap items-center">
      <AlertContent className="min-w-0 flex-1">
        <AlertTitle>{w.title(support.operatorName, support.access === "write" ? w.write : w.read, f.clock(hhmm))}</AlertTitle>
        <AlertDescription>{w.recorded}</AlertDescription>
      </AlertContent>
      <form action={leaveSupport}>
        <Button type="submit" size="sm">{w.leave}</Button>
      </form>
    </PageNote>
  );
}
