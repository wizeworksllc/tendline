"use client";

import type { ComponentPropsWithoutRef, ElementType } from "react";
import { Card, CardBody, Indicator, IndicatorItem, Status } from "@wizeworks/silicaui-react";
import { AlertTriangle, ChevronRight, CloudCheck, CloudOff, CloudUpload, type LucideIcon } from "../../icons";

// The consultant app's sync card (D-66, VISIT-11): how sending stands on this
// device, the same on a computer's sidebar footer, in the collapsed rail and
// on a phone. Counts and times only, never a client.

/** Everything sent; something waits; no signal; the office refused something. */
export type SyncState = "sent" | "waiting" | "offline" | "refused";

export type SyncStatus = {
  state: SyncState;
  /** The first line: "All sent", "2 waiting to send", "No signal", "1 not accepted". */
  title: string;
  /** The second line: "Last sent 11:42 AM", "Since 11:20 AM · 2 saved on this device". */
  line: string;
  /** The icon's accessible name when it shows alone: "All sent, last sent 11:42 AM". */
  label: string;
  /** Items saved on this device, waiting or refused. Above 0 there is something to act on. */
  count: number;
  /** Where the card goes: the app's "Waiting to send" page. */
  href: string;
};

const LOOK: Record<SyncState, { icon: LucideIcon; chip: string; dot: "success" | "warning" | "neutral" | "error" }> = {
  sent: { icon: CloudCheck, chip: "bg-success/15 text-success", dot: "success" },
  waiting: { icon: CloudUpload, chip: "bg-warning/15 text-warning", dot: "warning" },
  offline: { icon: CloudOff, chip: "bg-neutral/10 text-neutral", dot: "neutral" },
  refused: { icon: AlertTriangle, chip: "bg-error/15 text-error", dot: "error" },
};

/** The round icon on its soft tint: 32 px in the card, 36 px alone. */
function Chip({ status, size }: { status: SyncStatus; size: "card" | "alone" }) {
  const { icon: Icon, chip, dot } = LOOK[status.state];
  const round = (
    <span aria-hidden data-sync-chip={status.state} className={`grid shrink-0 place-items-center rounded-full ${chip} ${size === "card" ? "size-8" : "size-9"}`}>
      <Icon className={size === "card" ? "size-4" : "size-5"} />
    </span>
  );
  if (size === "card" || status.count === 0) return round;
  // Alone, a dot on the corner says something waits; the accessible name says what.
  return (
    <Indicator>
      <IndicatorItem aria-hidden data-sync-dot>
        <Status color={dot} size="sm" />
      </IndicatorItem>
      {round}
    </Indicator>
  );
}

type LinkProps = { linkAs?: ElementType | undefined; className?: string | undefined };

/**
 * The card: the icon, the title and the line, and a chevron when there is
 * something to act on. One link to the outbox over the whole card (D-64).
 */
export function SyncCard({ status, linkAs, className }: { status: SyncStatus } & LinkProps) {
  const Link: ElementType = linkAs ?? "a";
  return (
    <Card data-sync-card={status.state} className={`row-link-host ${className ?? ""}`}>
      <CardBody className="flex-row items-center gap-3 px-3 py-2.5">
        <Chip status={status} size="card" />
        <Link href={status.href} className="row-link flex min-w-0 flex-1 flex-col text-base-content no-underline">
          <span className="truncate text-sm font-semibold">{status.title}</span>
          <span className="text-xs text-secondary">{status.line}</span>
        </Link>
        {status.count > 0 && <ChevronRight aria-hidden data-sync-chevron className="size-4 shrink-0 text-secondary" />}
      </CardBody>
    </Card>
  );
}

/**
 * The icon alone, as a link to the outbox: the phone's top bar and the
 * collapsed rail. A 44 px target around the 36 px chip; its name is the label.
 * Other props (a tooltip's trigger props) go on the link.
 */
export function SyncButton({ status, linkAs, className, ...rest }: { status: SyncStatus } & LinkProps & Omit<ComponentPropsWithoutRef<"a">, "href" | "className">) {
  const Link: ElementType = linkAs ?? "a";
  return (
    <Link {...rest} href={status.href} aria-label={status.label} className={`grid size-11 shrink-0 place-items-center rounded-full ${className ?? ""}`}>
      <Chip status={status} size="alone" />
    </Link>
  );
}

/** The card under a phone's top bar: only while something waits or was refused. */
export function SyncNotice({ status, linkAs, className }: { status: SyncStatus | null } & LinkProps) {
  if (!status || status.count === 0) return null;
  return <SyncCard status={status} linkAs={linkAs} className={className} />;
}
