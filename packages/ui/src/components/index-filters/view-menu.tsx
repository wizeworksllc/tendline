"use client";

import type { ElementType } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@wizeworks/silicaui-react";
import { Check, ChevronDown } from "../../icons";
import { SEGMENT } from "../filter-bar/segment";

export interface ViewOption {
  href: string;
  label: string;
  /** Waiting there. */
  count?: number;
  on: boolean;
}

/**
 * D-159: the page's own views (Team hours, Mileage; List, Week, Month) as one menu, joined onto the search bar before
 * Filters. Each view is a link, so it can be shared and opened in a new tab. It stays on a phone, where it is the only
 * way between them. label: what it chooses ("View"); value: the view on screen.
 */
export function ViewMenu({ label, value, options, link: LinkAs = "a" }: { label: string; value: string; options: ViewOption[]; link?: ElementType }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <button type="button" aria-label={`${label}: ${value}`} className={`${SEGMENT} px-4 whitespace-nowrap @max-xl:px-3`}>
          <span className="@max-md:max-w-20 @max-md:truncate">{value}</span>
          <ChevronDown aria-hidden className="size-4 flex-none" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        {options.map((o) => (
          <DropdownMenuItem key={o.href} render={<LinkAs href={o.href} aria-current={o.on ? "page" : undefined} />}>
            <span className="flex w-full items-center gap-3">
              {o.on ? <Check aria-hidden className="size-4 flex-none text-primary" /> : <span aria-hidden className="size-4 flex-none" />}
              <span className={`flex-1 ${o.on ? "font-semibold text-primary" : ""}`}>{o.label}</span>
              {o.count ? <span className="text-secondary tabular-nums">{o.count}</span> : null}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** One look of the same records (List, Week, Day, Map). */
export interface ViewButton {
  key: string;
  label: string;
  href: string;
}

/**
 * D-169: the looks of one page, joined onto the search bar before Filters: a button each where the bar has the room, one
 * menu where it does not. Each is a link, so it can be shared and opened in a new tab.
 */
export function ViewButtons({ label, current, views, link: LinkAs = "a" }: { label: string; current: string; views: ViewButton[]; link?: ElementType }) {
  return (
    <>
      <nav aria-label={label} className="hidden @3xl:contents">
        {views.map((v) => (
          <LinkAs key={v.key} href={v.href} aria-current={v.key === current ? "page" : undefined} className={`${SEGMENT} px-4 ${v.key === current ? "bg-primary/10 text-primary" : ""}`}>
            {v.label}
          </LinkAs>
        ))}
      </nav>
      <span className="contents @3xl:hidden">
        <ViewMenu label={label} value={views.find((v) => v.key === current)?.label ?? ""} options={views.map((v) => ({ href: v.href, label: v.label, on: v.key === current }))} link={LinkAs} />
      </span>
    </>
  );
}
