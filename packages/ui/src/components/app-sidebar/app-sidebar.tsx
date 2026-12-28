"use client";

import { useEffect, useId, type ElementType, type ReactNode } from "react";
import {
  Avatar,
  Badge,
  Button,
  Divider,
  Indicator,
  IndicatorItem,
  Kbd,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarHeaderBrand,
  SidebarItem,
  SidebarProvider,
  SidebarTrigger,
  Status,
  Tooltip,
} from "@wizeworks/silicaui-react";
import { LogOut, Search, Settings2 } from "../../icons";
import { extraText, shownCount, Tenant } from "./parts";
import { SyncButton, SyncCard } from "../sync-card/sync-card";
import { CrisisCallButton } from "../crisis-call/crisis-call";
import { CrisisButton, CrisisCard } from "./crisis-card";
import { PhoneNav } from "./phone-nav";
import { YouBlock } from "./you-menu";
import type { SidebarItem as Item, SidebarProps } from "./types";
import { useRailViewport } from "./use-rail-viewport";

export type { CrisisLine, PinnedClient, SidebarItem, SidebarProps, YouItem } from "./types";

/** True while focus is somewhere typing goes, where Ctrl+[ must not toggle (NAV-04). */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/**
 * The staff and console sidebar (NAV-01 to NAV-13), built on Silica's Sidebar.
 * Presentational: props in, events out. Under 1024 px the phone navigation
 * (phone-nav.tsx) takes its place.
 */
export function AppSidebar(props: SidebarProps) {
  const { collapsed, onCollapsedChange } = props;
  const railViewport = useRailViewport();
  const isRail = collapsed ?? railViewport;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.altKey && !e.metaKey && e.key === "[" && !isTyping(e.target)) {
        e.preventDefault();
        onCollapsedChange(!isRail);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isRail, onCollapsedChange]);

  const state = collapsed === null ? "auto" : collapsed ? "collapsed" : "expanded";

  return (
    <>
      {props.phoneNav !== false && <PhoneNav {...props} />}

      <div className="sticky top-0 hidden h-dvh shrink-0 lg:block">
        <SidebarProvider collapsed={isRail} onCollapsedChange={onCollapsedChange}>
          <Panel {...props} state={state} isRail={isRail} />
        </SidebarProvider>
      </div>
    </>
  );
}

interface PanelProps extends SidebarProps {
  state: "expanded" | "collapsed" | "auto";
  isRail: boolean;
}

function Panel(props: PanelProps) {
  const { sections, pinned, user, labels, onSearch, onSignOut, poweredBy, state, isRail, linkAs } = props;
  const navId = useId();
  const Link: ElementType = linkAs ?? "a";

  return (
    <Sidebar data-sidebar={state} className="h-full">
      <SidebarHeader>
        <SidebarHeaderBrand>
          <Tenant {...props} />
        </SidebarHeaderBrand>
        <SidebarTrigger aria-label={isRail ? labels.expand : labels.collapse} aria-controls={navId} />
      </SidebarHeader>

      {/* CRISIS-07: outside what scrolls, so it is always in reach. Only the apps with a crisis log have it. */}
      <CrisisCallButton place={isRail ? "rail" : "sidebar"} />

      <SidebarContent>
        {onSearch && (
          <RailTip show={isRail} content={labels.search}>
            <Button
              onClick={onSearch}
              {...(isRail ? { shape: "square" as const } : {})}
              aria-label={isRail ? labels.search : undefined}
              className={isRail ? "mx-auto shrink-0" : "w-full shrink-0 justify-start font-normal"}
            >
              <Search aria-hidden />
              {!isRail && (
                <>
                  <span className="flex-1 truncate text-left text-secondary">{labels.search}</span>
                  <Kbd size="sm">Ctrl K</Kbd>
                </>
              )}
            </Button>
          </RailTip>
        )}
        <nav id={navId} aria-label={labels.nav} className="flex flex-col gap-3.5">
          {sections
            .filter((s) => s.items.length > 0)
            .map((s) => (
              <Group key={s.id} id={`${navId}-${s.id}`} label={s.label}>
                {s.items.map((item) => (
                  <NavItem key={item.id} item={item} isRail={isRail} Link={Link} />
                ))}
              </Group>
            ))}
          {pinned && pinned.items.length > 0 && (
            <Group id={`${navId}-pinned`} label={pinned.label}>
              {pinned.items.map((p) => (
                <li key={p.id}>
                  <RailTip show={isRail} content={`${p.initials}, ${p.detail}`}>
                    <SidebarItem
                      render={<Link href={p.href} />}
                      icon={<Avatar size="xs">{p.initials}</Avatar>}
                    >
                      <span className="sr-only">{p.initials}, </span>
                      <span className="text-xs text-secondary">{p.detail}</span>
                    </SidebarItem>
                  </RailTip>
                </li>
              ))}
            </Group>
          )}
        </nav>
      </SidebarContent>

      <SidebarFooter>
        {props.status &&
          (isRail ? (
            <RailTip show content={props.status.label}>
              <SyncButton status={props.status} linkAs={Link} className="mx-auto" />
            </RailTip>
          ) : (
            <SyncCard status={props.status} linkAs={Link} />
          ))}
        {props.crisis &&
          (isRail ? (
            <RailTip show content={props.crisis.label}>
              <CrisisButton line={props.crisis} className="mx-auto" />
            </RailTip>
          ) : (
            <CrisisCard line={props.crisis} />
          ))}
        <div className={isRail ? "flex flex-col items-center gap-2" : "flex items-center gap-2.5 px-1"}>
          <YouBlock user={user} label={labels.you} isRail={isRail} Link={Link} />
          {user.settingsHref && (
            <RailTip show={isRail} content={labels.settings}>
              {/* The current page shows as the plain button: white with a border, like a current nav item. */}
              <Button
                render={<Link href={user.settingsHref} />}
                {...(user.settingsCurrent ? {} : { variant: "ghost" as const })}
                shape="square"
                size="sm"
                aria-label={labels.settings}
                aria-current={user.settingsCurrent ? "page" : undefined}
              >
                <Settings2 aria-hidden />
              </Button>
            </RailTip>
          )}
          {onSignOut && labels.signOut && (
            <RailTip show={isRail} content={labels.signOut}>
              <Button variant="ghost" shape="square" size="sm" aria-label={labels.signOut} onClick={onSignOut}>
                <LogOut aria-hidden />
              </Button>
            </RailTip>
          )}
        </div>
        {poweredBy && (
          <>
            <Divider className="my-0" />
            <RailTip show={isRail} content={`${labels.poweredBy} Tendline`}>
              {/* The credit always uses Tendline's own artwork and colours (navigation.md §12). */}
              <div className={isRail ? "flex justify-center" : "flex items-center gap-1.5 px-1 text-xs text-secondary"}>
                {isRail ? (
                  <img src="/brand/tendline-symbol.svg" alt={`${labels.poweredBy} Tendline`} width={20} height={20} />
                ) : (
                  <>
                    <span>{labels.poweredBy}</span>
                    <img src="/brand/tendline-horizontal.svg" alt="Tendline" width={78} height={14} />
                  </>
                )}
              </div>
            </RailTip>
          </>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}

function Group({ id, label, children }: { id: string; label?: string | undefined; children: ReactNode }) {
  return (
    <SidebarGroup>
      {label && <SidebarGroupLabel id={id}>{label}</SidebarGroupLabel>}
      <ul aria-labelledby={label ? id : undefined} className="flex flex-col gap-0.5">
        {children}
      </ul>
    </SidebarGroup>
  );
}

function RailTip({ show, content, children }: { show: boolean; content: string; children: React.ReactElement }) {
  return (
    <Tooltip content={content} side="right" delay={300} disabled={!show}>
      {children}
    </Tooltip>
  );
}

function NavItem({
  item,
  isRail,
  Link,
}: {
  item: Item;
  isRail: boolean;
  Link: ElementType;
}) {
  const Icon = item.icon;
  const count = shownCount(item);
  const extra = extraText(item, count);
  // In the rail the count and the on-call dot ride on the icon's corner.
  const icon =
    isRail && (count || item.status) ? (
      <Indicator>
        <IndicatorItem aria-hidden>
          {count ? <Badge color="primary" size="xs">{count}</Badge> : <Status color="success" size="sm" />}
        </IndicatorItem>
        <Icon aria-hidden />
      </Indicator>
    ) : (
      <Icon aria-hidden />
    );
  const name = extra ? `${item.label}, ${extra}` : item.label;
  return (
    <li>
      <RailTip show={isRail} content={name}>
        <SidebarItem
          // The rail hides the words, so the link says its name itself.
          aria-label={isRail ? name : undefined}
          render={<Link href={item.href} />}
          icon={icon}
          active={item.current}
          trailing={
            count && (
              <Badge color="primary" size="sm" aria-hidden>
                {count}
              </Badge>
            )
          }
        >
          <span className="block truncate">
            {item.label}
            {extra && <span className="sr-only">, {extra}</span>}
          </span>
          {item.status && (
            <span aria-hidden className="flex items-center gap-1.5 text-xs text-success">
              <Status color="success" size="sm" />
              {item.status.text}
            </span>
          )}
        </SidebarItem>
      </RailTip>
    </li>
  );
}
