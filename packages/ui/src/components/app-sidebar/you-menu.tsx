"use client";

import type { ElementType } from "react";
import { Avatar, Button, DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@wizeworks/silicaui-react";
import { ChevronsUpDown } from "../../icons";
import type { SidebarProps } from "./types";

/**
 * D-104: the person at the foot of the sidebar. With pages about the person
 * (their profile, language, calendar), it opens a menu of them; without, it
 * is their name alone. The name in text names the button, also on the rail,
 * where it is out of sight (PLAT-08).
 */
export function YouBlock({ user, label, isRail, Link }: { user: SidebarProps["user"]; label: string | undefined; isRail: boolean; Link: ElementType }) {
  const avatar = (
    <Avatar size="sm" aria-hidden>
      {user.initials}
    </Avatar>
  );
  const who = (
    <span className={isRail ? "sr-only" : "flex min-w-0 flex-1 flex-col text-left"}>
      <span className="truncate text-sm font-semibold">{user.name}</span>
      {isRail ? ", " : null}
      <span className="truncate text-xs font-normal text-secondary">{user.role}</span>
    </span>
  );
  const items = user.menu ?? [];
  if (!items.length) {
    return (
      <>
        {avatar}
        {!isRail && who}
      </>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <Button
          variant="ghost"
          data-you-menu
          className={isRail ? "size-10 p-0" : "h-auto min-h-11 min-w-0 flex-1 justify-start gap-2.5 px-1 py-1"}
        >
          {avatar}
          {who}
          {!isRail && <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 text-secondary" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={isRail ? "right" : "top"} align={isRail ? "end" : "start"} className="min-w-56">
        <DropdownMenuGroup>
          {label && <DropdownMenuLabel className="normal-case text-sm font-semibold text-secondary">{label}</DropdownMenuLabel>}
          {items.map(({ id, label: name, href, icon: Icon, current }) => (
            <DropdownMenuItem key={id} render={<Link href={href} aria-current={current ? "page" : undefined} />}>
              <Icon aria-hidden />
              {name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
