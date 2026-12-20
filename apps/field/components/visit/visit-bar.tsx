import Link from "next/link";
import type { ReactNode } from "react";
import { Button, Heading, Navbar } from "@wizeworks/silicaui-react";
import type { MyVisit } from "@tendline/contracts";
import { ChevronLeft, PhoneCall, ShieldAlert, UserRound } from "@tendline/ui/icons";
import { BackLink } from "@/components/back-link";
import { SyncState } from "@/components/outbox-sync";
import type { Words } from "@/components/today/top-card";
import { clientName } from "@/lib/format";

/** What is done and where: "Focus Based Services at Sunrise Day Program". */
export function visitLine({ visit: v }: MyVisit, { t }: Words): string {
  const what = v.service.name;
  if (v.facility) return t.home.atPlace(what, v.facility.name);
  return v.location === "home" ? t.home.atHome(what) : v.location === "community" ? t.home.inCommunity(what) : what;
}

export const crisisPlanHref = (mine: MyVisit) => `/plans/${mine.crisisPlanId}?from=/visits/${mine.visit.id}`;

/** The crisis line as a call. A plain link with the button look: a tel: link is not a button. `short`: the words on a phone. */
export function CrisisLine({ number, label, short = label, className = "" }: { number: string | null; label: string; short?: string; className?: string }) {
  if (!number) return null;
  return (
    <a href={`tel:${number.replace(/[^\d+]/g, "")}`} aria-label={label} className={`btn whitespace-nowrap ${className}`}>
      <PhoneCall aria-hidden />
      <span className="md:hidden">{short}</span>
      <span className="max-md:hidden">{label}</span>
    </a>
  );
}

/**
 * VISIT-21: who the visit is with, at the top of the visit before, during and
 * after it. A phone has the way back, the name and the record; a tablet adds
 * the crisis plan and the crisis line; from 1024 px it is the page's heading
 * with the visit's state and all three as buttons.
 */
export function VisitBar({ mine, state, crisisLine, words }: { mine: MyVisit; state?: ReactNode; crisisLine: string | null; words: Words }) {
  const { t } = words;
  const v = mine.visit;
  const record = `/individuals/${v.client.id}`;
  return (
    <Navbar data-app-bar className="sticky top-0 z-20 shrink-0 gap-1 md:gap-2 lg:static lg:min-h-0 lg:items-end lg:gap-2.5 lg:border-0 lg:bg-transparent lg:px-10 lg:pt-6 lg:pb-0 lg:shadow-none">
      <span className="lg:hidden">
        <BackLink href="/" label={t.visit.backToToday} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col lg:gap-1">
        <Link href="/" className="link link-hover inline-flex min-h-7 items-center gap-1 self-start text-sm font-semibold text-primary max-lg:hidden">
          <ChevronLeft aria-hidden className="size-4" />
          {t.home.title}
        </Link>
        <span className="flex items-center gap-3">
          <Heading level={1} size={5} className="min-w-0 truncate leading-tight lg:text-3xl lg:whitespace-normal">{clientName(v.client)}</Heading>
          <span className="contents max-lg:hidden">{state}</span>
        </span>
        <span className="truncate text-xs text-secondary lg:text-base lg:whitespace-normal">{visitLine(mine, words)}</span>
      </div>
      <Button render={<Link href={record} />} variant="ghost" shape="square" aria-label={t.home.openRecord} className="lg:hidden">
        <UserRound aria-hidden />
      </Button>
      <Button render={<Link href={record} />} className="max-lg:hidden">
        <UserRound aria-hidden />
        {t.home.openRecord}
      </Button>
      {mine.crisisPlanId && (
        <Button render={<Link href={crisisPlanHref(mine)} />} className="max-md:hidden">
          <ShieldAlert aria-hidden />
          {t.home.crisisPlan}
        </Button>
      )}
      <CrisisLine number={crisisLine} label={t.home.crisisLine} className="max-md:hidden" />
      <span className="lg:hidden">
        <SyncState />
      </span>
    </Navbar>
  );
}
