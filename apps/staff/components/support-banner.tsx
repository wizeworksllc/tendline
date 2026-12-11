import { Alert, AlertContent, AlertDescription, AlertTitle, Button } from "@wizeworks/silicaui-react";
import type { SupportAccess } from "@tendline/contracts";
import { leaveSupport } from "@/app/support/actions";
import { readerZone } from "@/lib/zone";

/**
 * TEN-10, D-32: on every page while Tendline support is in the agency. Says
 * who, how much they may do, and until when, so nobody forgets they are inside
 * someone else's agency. Leave ends this session at once.
 */
export async function SupportBanner({ support }: { support: SupportAccess }) {
  const zone = await readerZone();
  const until = new Intl.DateTimeFormat("en-US", { timeStyle: "short", ...(zone ? { timeZone: zone } : {}) }).format(new Date(support.endsAt));
  return (
    <Alert color="warning" variant="soft" className="mb-6 flex-wrap items-center">
      <AlertContent className="min-w-0 flex-1">
        <AlertTitle>
          {support.operatorName}, Tendline support · {support.access === "write" ? "read and change" : "read only"} until {until}
        </AlertTitle>
        <AlertDescription>Everything you open or change is recorded under your name and shown to the agency&apos;s Owners.</AlertDescription>
      </AlertContent>
      <form action={leaveSupport}>
        <Button type="submit" size="sm">Leave</Button>
      </form>
    </Alert>
  );
}
