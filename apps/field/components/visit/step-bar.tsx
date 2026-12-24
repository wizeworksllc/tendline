import { Heading, Navbar } from "@wizeworks/silicaui-react";
import type { MyVisit } from "@tendline/contracts";
import { BackLink } from "@/components/back-link";
import { SyncState } from "@/components/outbox-sync";
import { PageCrumbs } from "@/components/record-parts";
import type { Words } from "@/components/today/top-card";
import { clientName } from "@/lib/format";
import { CrisisLine, visitLine } from "./visit-bar";
import { PAGE_TITLE } from "@/lib/title";

/**
 * VISIT-22: the top of check-in and check-out. The step is the title, with
 * whose visit it is under it: the name and the time on a phone, the service,
 * the place and the hours from 768 px. The crisis line is always one press away.
 * From 1024 px the breadcrumb is over it (D-131): Today, the visit, then the step
 * before this one when it is not the visit.
 */
export function StepBar({ mine, title, short, back, crisisLine, words }: { mine: MyVisit; title: string; short: string; back: { href: string; label: string; text: string }; crisisLine: string | null; words: Words }) {
  const { t, f } = words;
  const v = mine.visit;
  const name = clientName(v.client);
  const visit = `/visits/${v.id}`;
  const crumbs = [{ label: t.home.title, href: "/" }, { label: name, href: visit }, ...(back.href === visit ? [] : [{ label: back.text, href: back.href }]), { label: title }];
  return (
    <Navbar data-app-bar className="sticky top-0 z-20 shrink-0 gap-1 md:gap-2 lg:static lg:min-h-0 lg:items-end lg:gap-2.5 lg:border-0 lg:bg-transparent lg:px-10 lg:pt-6 lg:pb-0 lg:shadow-none">
      <span className="lg:hidden">
        <BackLink href={back.href} label={back.label} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col lg:gap-1">
        <span className="max-lg:hidden">
          <PageCrumbs items={crumbs} />
        </span>
        <Heading level={1} size={5} className={`min-w-0 truncate leading-tight lg:whitespace-normal ${PAGE_TITLE}`}>
          <span className="md:hidden">{short}</span>
          <span className="max-md:hidden">{title}</span>
        </Heading>
        <span className="truncate text-xs text-secondary md:hidden">{name}, {f.clock(v.scheduledStart.time)}</span>
        <span className="truncate text-xs text-secondary max-md:hidden lg:text-base lg:whitespace-normal">{name}, {visitLine(mine, words)}, {f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}</span>
      </div>
      <CrisisLine number={crisisLine} label={t.home.crisisLine} short={t.home.crisisLineShort} className="max-md:px-3" />
      <span className="lg:hidden">
        <SyncState />
      </span>
    </Navbar>
  );
}
