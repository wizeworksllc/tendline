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
