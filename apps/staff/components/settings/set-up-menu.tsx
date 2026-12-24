"use client";

import Link from "next/link";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@wizeworks/silicaui-react";
import { ChevronDown, Settings2 } from "@tendline/ui/icons";

/** The Set up button and its menu (D-147): each settings page by name, with what it holds. */
export function SetUpMenu({ label, items }: { label: string; items: { href: string; label: string; summary: string }[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <Button>
          <Settings2 aria-hidden />
          {label}
          <ChevronDown aria-hidden className="max-sm:hidden" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
        {items.map((item) => (
          <DropdownMenuItem key={item.href} render={<Link href={item.href} />}>
            <span className="flex min-w-0 flex-col gap-0.5 whitespace-normal">
              <span className="font-semibold">{item.label}</span>
              <span className="text-sm text-secondary">{item.summary}</span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
