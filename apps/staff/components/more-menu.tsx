"use client";

import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@wizeworks/silicaui-react";
import { Ellipsis } from "@tendline/ui/icons";

export interface MoreItem {
  label: string;
  onSelect: () => void;
}

/**
 * A page header's rare or dangerous actions (Void, Delete, Make inactive) behind
 * one ellipsis button, so the header holds the main action and one or two
 * plain buttons (layout.md, Page header). Each item opens its own confirm
 * dialog, which the caller renders outside the menu.
 */
export function MoreMenu({ label, items }: { label: string; items: MoreItem[] }) {
  if (!items.length) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        {/* On a phone the header's buttons share the row; this one keeps its square size (flex-none wins over the row's flex-1). */}
        <Button shape="square" aria-label={label} className="max-sm:flex-none!">
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((i) => (
          <DropdownMenuItem key={i.label} onClick={i.onSelect}>
            {i.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
