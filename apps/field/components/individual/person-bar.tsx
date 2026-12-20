import Link from "next/link";
import { Button, Heading, Navbar } from "@wizeworks/silicaui-react";
import type { MyClient } from "@tendline/contracts";
import { AlertTriangle, ChevronLeft, ShieldAlert } from "@tendline/ui/icons";
import { BackLink } from "@/components/back-link";
import { SyncState } from "@/components/outbox-sync";
import type { Words } from "@/components/today/top-card";
import { CrisisLine } from "@/components/visit/visit-bar";
import { clientName } from "@/lib/format";

const crisisPlanOf = (k: MyClient) => `/plans/${k.crisisPlanId}?from=/individuals/${k.client.id}`;
const reportAbout = (k: MyClient) => `/incidents?report=new&about=${k.client.id}`;

/**
 * VISIT-23: whose page this is, above every tab. Under 1024 px the way back,
 * the name and the crisis line; from there the page's heading, with the crisis
 * plan and Report incident beside it (below that they are on the Overview).
 */
export function PersonBar({ k, crisisLine, words: { t } }: { k: MyClient; crisisLine: string | null; words: Words }) {
  const line = k.service && (k.facility ? t.home.atPlace(k.service, k.facility.name) : k.service);
  return (
    <Navbar data-app-bar className="sticky top-0 z-20 shrink-0 gap-1 md:gap-2 lg:static lg:min-h-0 lg:items-end lg:gap-2.5 lg:border-0 lg:bg-transparent lg:px-10 lg:pt-6 lg:pb-0 lg:shadow-none">
      <span className="lg:hidden">
        <BackLink href="/individuals" label={t.clients.back} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col lg:gap-1">
        <Link href="/individuals" className="link link-hover inline-flex min-h-7 items-center gap-1 self-start text-sm font-semibold text-primary max-lg:hidden">
          <ChevronLeft aria-hidden className="size-4" />
          {t.clients.title}
        </Link>
        <Heading level={1} size={5} className="min-w-0 truncate leading-tight lg:text-3xl lg:whitespace-normal">{clientName(k.client)}</Heading>
        {line && <span className="truncate text-xs text-secondary lg:text-base lg:whitespace-normal">{line}</span>}
      </div>
      {k.crisisPlanId && (
        <Button render={<Link href={crisisPlanOf(k)} />} className="max-lg:hidden">
          <ShieldAlert aria-hidden />
          {t.home.crisisPlan}
        </Button>
      )}
      <Button render={<Link href={reportAbout(k)} />} className="max-lg:hidden">
        <AlertTriangle aria-hidden />
        {t.home.reportIncident}
      </Button>
      <CrisisLine number={crisisLine} label={t.home.crisisLine} short={t.home.crisisLineShort} />
      <span className="lg:hidden">
        <SyncState />
      </span>
    </Navbar>
  );
}

/** Crisis plan and Report incident side by side on a phone or tablet, where the bar has no room for them. */
export function PersonActions({ k, words: { t }, className = "" }: { k: MyClient; words: Words; className?: string }) {
  return (
    <div className={`flex flex-wrap gap-2 lg:hidden ${className}`}>
      {k.crisisPlanId && (
        <Button render={<Link href={crisisPlanOf(k)} />} className="min-h-11 flex-1 px-2 whitespace-nowrap max-[24rem]:text-sm">
          <ShieldAlert aria-hidden />
          {t.home.crisisPlan}
        </Button>
      )}
      <Button render={<Link href={reportAbout(k)} />} className="min-h-11 flex-1 px-2 whitespace-nowrap max-[24rem]:text-sm">
        <AlertTriangle aria-hidden />
        {t.home.reportIncident}
      </Button>
    </div>
  );
}
