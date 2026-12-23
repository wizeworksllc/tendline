import Link from "next/link";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { ChevronLeft } from "@tendline/ui/icons";
import { FitPanel } from "./fit-panel";

/**
 * A list with one of its records open beside it (Approvals, Referrals). The list
 * takes the room; the panel keeps a reading width. Below xl only one shows: the
 * list, or the record once one is chosen. On wide screens the panel reaches from
 * under the page header to the bottom of the window, however short the list is.
 */
export function ListAndPanel({ chosen, labelledBy, list, panel }: { chosen: boolean; labelledBy: string; list: React.ReactNode; panel: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-page xl:grid-cols-[minmax(0,1fr)_minmax(22rem,26rem)] 2xl:grid-cols-[minmax(0,1fr)_30rem]">
      <div className={`flex min-w-0 flex-col gap-3 ${chosen ? "max-xl:hidden" : ""}`}>{list}</div>
      <FitPanel labelledBy={labelledBy} className={`min-w-0 xl:sticky xl:top-6 xl:h-[var(--panel-h,calc(100dvh-14rem))] ${chosen ? "" : "max-xl:hidden"}`}>
        {panel}
      </FitPanel>
    </div>
  );
}

/**
 * The record beside the list. On wide screens it fills the panel's height (see
 * ListAndPanel): the details scroll, and the decision row stays in view. Below xl the
 * panel is the page: "Back to the list" shows, and the decision row sticks above
 * the dock (lg and up has no dock). The decision row is a container, so its
 * buttons can shorten their words when the panel is narrow.
 */
export function SidePanel({ back, backLabel, footer, children }: { back: string; backLabel: string; footer?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card className="overflow-visible xl:h-full xl:overflow-hidden">
      <CardBody className="flex min-h-0 flex-col gap-5 xl:overflow-y-auto">
        <Link href={back} scroll={false} className="link link-hover flex items-center gap-1 text-sm text-secondary xl:hidden">
          <ChevronLeft aria-hidden className="size-4" />
          {backLabel}
        </Link>
        {children}
      </CardBody>
      {footer && (
        <CardBody className="@container sticky bottom-16 z-10 shrink-0 rounded-b-box border-t border-base-300 bg-base-100 py-3 lg:bottom-0 xl:static">
          <div className="flex flex-wrap items-center gap-2.5">{footer}</div>
        </CardBody>
      )}
    </Card>
  );
}

/**
 * The panel's heading: the name, with a status at its end, then the smaller
 * lines under it. Same size in every panel. A long name (a task's title) wraps to
 * a second line before it is cut, so it can be read.
 */
export function SidePanelHeader({ id, title, aside, children }: { id: string; title: string; aside?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="flex flex-col gap-1">
      <div className="flex items-start justify-between gap-2">
        <Heading level={2} size={4} id={id} className="min-w-0 line-clamp-2 break-words">{title}</Heading>
        {aside && <span className="shrink-0 pt-0.5">{aside}</span>}
      </div>
      {children}
    </header>
  );
}
