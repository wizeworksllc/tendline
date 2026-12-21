"use client";

import { Fragment, type ElementType } from "react";
import {
  Avatar,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Indicator,
  IndicatorItem,
  Status,
} from "@wizeworks/silicaui-react";
import { ChevronsUpDown } from "../../icons";
import { extraText, shownCount } from "./parts";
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
  const waiting = items.filter((i) => shownCount(i));
  // The dot in words, for a screen reader.
  const news = waiting.length ? <span className="sr-only">, {waiting.map((i) => `${i.label} ${extraText(i, shownCount(i))}`).join(", ")}</span> : null;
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
          {waiting.length ? (
            <Indicator>
              <IndicatorItem aria-hidden>
                <Status color="primary" size="sm" />
              </IndicatorItem>
              {avatar}
            </Indicator>
          ) : (
            avatar
          )}
          {who}
          {news}
          {!isRail && <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 text-secondary" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={isRail ? "right" : "top"} align={isRail ? "end" : "start"} className="min-w-56">
        <DropdownMenuGroup>
          {label && <DropdownMenuLabel className="normal-case text-sm font-semibold text-secondary">{label}</DropdownMenuLabel>}
          {items.map((item) => {
            const { id, label: name, href, icon: Icon, current, divided } = item;
            const count = shownCount(item);
            return (
              <Fragment key={id}>
                {divided && <DropdownMenuSeparator />}
                <DropdownMenuItem render={<Link href={href} aria-current={current ? "page" : undefined} />}>
                  <Icon aria-hidden />
                  {name}
                  {count && (
                    <>
                      <span className="sr-only">, {extraText(item, count)}</span>
                      <Badge color="primary" size="sm" aria-hidden className="ms-auto">{count}</Badge>
                    </>
                  )}
                </DropdownMenuItem>
              </Fragment>
            );
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
