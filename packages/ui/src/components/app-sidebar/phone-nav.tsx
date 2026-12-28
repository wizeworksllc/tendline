"use client";

import { useState, type ElementType } from "react";
import {
  Avatar,
  Badge,
  Button,
  Dock,
  DockItem,
  DockLabel,
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  Indicator,
  IndicatorItem,
  Menu,
  MenuItem,
  MenuTitle,
  Navbar,
  NavbarEnd,
  NavbarStart,
  Status,
} from "@wizeworks/silicaui-react";
import { Ellipsis, LogOut, Search, Settings2, X } from "../../icons";
import { CrisisCallButton } from "../crisis-call/crisis-call";
import { extraText, shownCount, Tenant } from "./parts";
import type { SidebarItem, SidebarProps, YouItem } from "./types";

/** How many places the dock holds before More (navigation.md §11). */
const DOCK_SIZE = 4;

/**
 * Phone navigation (NAV-11), under 1024 px: the agency at the top, a dock at
 * the bottom with the first places for this role, and More, which opens a
 * bottom sheet with everything the dock has no room for.
 */
export function PhoneNav(props: SidebarProps) {
  const { sections, labels } = props;
  const [open, setOpen] = useState(false);
  const all = sections.flatMap((s) => s.items);
  const { docked, rest } = split(all, props.dock);

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      {props.phoneBar !== false && <Navbar data-app-bar className="sticky top-0 z-20 lg:hidden">
        {/* A long agency name shrinks and ends in "…", so search stays on the screen at 360 px. */}
        <NavbarStart className="min-w-0">
          <Tenant {...props} isRail={false} />
        </NavbarStart>
        <CrisisCallButton place="bar" />
        {props.onSearch && (
          <NavbarEnd className="flex-none">
            <Button variant="ghost" shape="square" aria-label={labels.search} onClick={props.onSearch}>
              <Search aria-hidden />
            </Button>
          </NavbarEnd>
        )}
      </Navbar>}

      {props.phoneDock !== false && <Dock data-app-dock aria-label={labels.nav} className="fixed inset-x-0 bottom-0 z-20 lg:hidden">
        {docked.map((item) => (
          <DockLink key={item.id} item={item} Link={props.linkAs ?? "a"} />
        ))}
        <MoreButton label={labels.more} open={open} rest={rest} menu={props.user.menu ?? []} />
      </Dock>}

      <DrawerContent side="bottom" data-app-sheet aria-label={labels.more}>
        <MoreSheet {...props} rest={rest} close={() => setOpen(false)} />
      </DrawerContent>
    </Drawer>
  );
}

/** The dock's places, by the app's own choice or the first ones, and everything left for More. */
export function split(all: SidebarItem[], dock?: string[]): { docked: SidebarItem[]; rest: SidebarItem[] } {
  const docked = dock ? dock.flatMap((id) => all.find((i) => i.id === id) ?? []).slice(0, DOCK_SIZE) : all.slice(0, DOCK_SIZE);
  return { docked, rest: all.filter((i) => !docked.includes(i)) };
}

function DockLink({ item, Link }: { item: SidebarItem; Link: ElementType }) {
  const Icon = item.icon;
  const count = shownCount(item);
  const extra = extraText(item, count);
  return (
    <Link
      href={item.href}
      aria-current={item.current ? "page" : undefined}
      className={item.current ? "dock-item dock-item-active" : "dock-item"}
    >
      {count ? (
        <Indicator>
          <IndicatorItem aria-hidden>
            <Badge color="primary" size="xs">{count}</Badge>
          </IndicatorItem>
          <Icon aria-hidden />
        </Indicator>
      ) : (
        <Icon aria-hidden />
      )}
      {/* One line under the icon, never two (navigation.md §11, §12). */}
      <DockLabel className="max-w-full truncate">
        {item.dockLabel ?? item.label}
        {extra && <span className="sr-only">, {extra}</span>}
      </DockLabel>
    </Link>
  );
}

/** Current when the page lives behind it; a dot when a place behind it has something waiting. */
function MoreButton({ label, open, rest, menu }: { label: string; open: boolean; rest: SidebarItem[]; menu: YouItem[] }) {
  const current = rest.some((i) => i.current) || menu.some((i) => i.current && i.divided);
  const waiting = [...rest, ...menu].filter((i) => shownCount(i));
  return (
    <DrawerTrigger>
      <DockItem active={current || open}>
        {waiting.length ? (
          <Indicator>
            <IndicatorItem aria-hidden>
              <Status color="primary" size="sm" />
            </IndicatorItem>
            <Ellipsis aria-hidden />
          </Indicator>
        ) : (
          <Ellipsis aria-hidden />
        )}
        <DockLabel>
          {label}
          {waiting.length > 0 && (
            <span className="sr-only">, {waiting.map((i) => `${i.label} ${extraText(i, shownCount(i))}`).join(", ")}</span>
          )}
        </DockLabel>
      </DockItem>
    </DrawerTrigger>
  );
}

/**
 * The More sheet: search, then only the places the dock has no room for, by
 * section, then pinned clients, then the signed-in person and Settings.
 */
function MoreSheet(props: SidebarProps & { rest: SidebarItem[]; close: () => void }) {
  const { labels } = props;
  return (
    <>
      <DrawerHeader sticky>
        <DrawerTitle>{labels.more}</DrawerTitle>
        <DrawerClose>
          <Button variant="ghost" shape="square" size="sm" aria-label={labels.close}>
            <X aria-hidden />
          </Button>
        </DrawerClose>
      </DrawerHeader>
      <SheetBody {...props} />
    </>
  );
}

/** Everything under the sheet's title bar. Exported for the tests, which cannot open the sheet. */
export function SheetBody({
  sections,
  pinned,
  user,
  labels,
  onSearch,
  onSignOut,
  poweredBy,
  linkAs,
  rest,
  close,
}: SidebarProps & { rest: SidebarItem[]; close: () => void }) {
  const Link: ElementType = linkAs ?? "a";
  const restIds = new Set(rest.map((i) => i.id));
  const groups = sections
    .map((s) => ({ ...s, items: s.items.filter((i) => restIds.has(i.id)) }))
    .filter((s) => s.items.length > 0);

  return (
    <>
      {onSearch && (
        <Button
          className="w-full shrink-0 justify-start font-normal"
          onClick={() => {
            close();
            onSearch();
          }}
        >
          <Search aria-hidden />
          <span className="text-secondary">{labels.search}</span>
        </Button>
      )}

      <nav aria-label={labels.nav} className="flex flex-col gap-4">
        {groups.map((g) => (
          <Menu key={g.id}>
            {g.label && <MenuTitle>{g.label}</MenuTitle>}
            {g.items.map((item) => (
              <SheetItem key={item.id} item={item} Link={Link} close={close} />
            ))}
          </Menu>
        ))}
        {pinned && pinned.items.length > 0 && (
          <Menu>
            <MenuTitle>{pinned.label}</MenuTitle>
            {pinned.items.map((p) => (
              <MenuItem key={p.id}>
                <Link href={p.href} onClick={close}>
                  <Avatar size="xs">{p.initials}</Avatar>
                  <span className="sr-only">{p.initials}, </span>
                  {p.detail}
                </Link>
              </MenuItem>
            ))}
          </Menu>
        )}
      </nav>

      <Menu>
        <MenuItem className="flex items-center gap-3 px-3 py-2">
          <Avatar size="sm" aria-hidden>
            {user.initials}
          </Avatar>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold">{user.name}</span>
            <span className="truncate text-xs text-secondary">{user.role}</span>
          </span>
        </MenuItem>
        {/* D-104: the pages about the person, then the agency's settings. */}
        {user.menu?.map((item) => {
          const { id, label, href, icon: Icon, current } = item;
          const count = shownCount(item);
          return (
            <MenuItem key={id}>
              <Link href={href} onClick={close} aria-current={current ? "page" : undefined}>
                <Icon aria-hidden />
                <span className="min-w-0 flex-1">
                  {label}
                  {count && <span className="sr-only">, {extraText(item, count)}</span>}
                </span>
                {count && <Badge color="primary" size="sm" aria-hidden>{count}</Badge>}
              </Link>
            </MenuItem>
          );
        })}
        {user.settingsHref && (
          <MenuItem>
            <Link href={user.settingsHref} onClick={close} aria-current={user.settingsCurrent ? "page" : undefined}>
              <Settings2 aria-hidden />
              {labels.settings}
            </Link>
          </MenuItem>
        )}
        {onSignOut && labels.signOut && (
          <MenuItem>
            <button type="button" onClick={() => {
                close();
                onSignOut();
              }}>
              <LogOut aria-hidden />
              {labels.signOut}
            </button>
          </MenuItem>
        )}
      </Menu>

      {poweredBy && (
        // The credit always uses Tendline's own artwork and colours (navigation.md §12).
        <p className="flex items-center justify-center gap-1.5 text-xs text-secondary">
          {labels.poweredBy}
          <img src="/brand/tendline-horizontal.svg" alt="Tendline" width={78} height={14} />
        </p>
      )}
    </>
  );
}

function SheetItem({ item, Link, close }: { item: SidebarItem; Link: ElementType; close: () => void }) {
  const Icon = item.icon;
  const count = shownCount(item);
  const extra = extraText(item, count);
  return (
    <MenuItem>
      <Link href={item.href} onClick={close} aria-current={item.current ? "page" : undefined}>
        <Icon aria-hidden />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate">
            {item.label}
            {extra && <span className="sr-only">, {extra}</span>}
          </span>
          {item.status && (
            <span aria-hidden className="flex items-center gap-1.5 text-xs text-success">
              <Status color="success" size="sm" />
              {item.status.text}
            </span>
          )}
        </span>
        {count && (
          <Badge color="primary" size="sm" aria-hidden>
            {count}
          </Badge>
        )}
      </Link>
    </MenuItem>
  );
}
