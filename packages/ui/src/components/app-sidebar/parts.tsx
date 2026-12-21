"use client";

import type { ElementType } from "react";
import { Avatar, Button } from "@wizeworks/silicaui-react";
import { ChevronsUpDown } from "../../icons";
import type { SidebarItem, SidebarProps } from "./types";

// Pieces the desktop sidebar and the phone navigation share.

export const countText = (n: number) => (n > 99 ? "99+" : String(n));

/** What a screen reader hears after an item's name: its count and on-call status. */
export const extraText = (item: Pick<SidebarItem, "countLabel" | "status">, count: string | null) =>
  [count && (item.countLabel ? `${count} ${item.countLabel}` : count), item.status?.text].filter(Boolean).join(", ");

/** The item's count as shown, or null when there is nothing waiting. */
export const shownCount = (item: Pick<SidebarItem, "count">) => (item.count && item.count > 0 ? countText(item.count) : null);

export function Tenant({ tenant, labels, linkAs, isRail }: SidebarProps & { isRail: boolean }) {
  const Link: ElementType = linkAs ?? "a";
  // PLAT-08: the mark is a picture of the name, so it is hidden from screen
  // readers. The link is named by the agency's name in text (out of sight on the
  // rail), never by an aria-label the visible initials don't match.
  const avatar = tenant.logoUrl ? (
    <Avatar size="sm" shape="rounded" src={tenant.logoUrl} alt="" aria-hidden />
  ) : (
    <Avatar size="sm" shape="rounded" color="primary" aria-hidden>
      {tenant.initials}
    </Avatar>
  );
  const inner = (
    <>
      {avatar}
      <span className={isRail ? "sr-only" : "truncate font-bold"}>{tenant.name}</span>
      {!isRail && tenant.switchable && <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 text-secondary" />}
    </>
  );
  return tenant.switchable ? (
    <Button variant="ghost" className="min-w-0 px-1" aria-label={`${labels.switchAgency}: ${tenant.name}`}>
      {inner}
    </Button>
  ) : (
    <Link href={tenant.href} className="flex min-w-0 items-center gap-2.5 p-1">
      {inner}
    </Link>
  );
}
