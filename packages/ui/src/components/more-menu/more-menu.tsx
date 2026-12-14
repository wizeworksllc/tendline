"use client";

import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@wizeworks/silicaui-react";
import { Ellipsis } from "../../icons";

export interface MoreItem {
  label: string;
  onSelect: () => void;
  /** A destructive item (Take down…, Delete…): shown in red, as components.md asks. Put it last. */
  danger?: boolean;
}

/**
 * D-65: a page header's rare or destructive actions (Cancel visit, Delete,
 * Void, Make inactive), behind one icon button named "More". Each item opens
 * its own confirm dialog, held by the caller with open and onOpenChange, so
 * the dialog outlives the menu.
 */
export function MoreMenu({ label, items }: { label: string; items: MoreItem[] }) {
  if (!items.length) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <Button shape="square" aria-label={label} className="max-sm:flex-none!">
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((item) => (
          <DropdownMenuItem key={item.label} onClick={item.onSelect} {...(item.danger ? { className: "text-error" } : {})}>
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
