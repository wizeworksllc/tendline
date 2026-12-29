"use client";

import { Button } from "@wizeworks/silicaui-react";
import { Printer } from "@tendline/ui/icons";

/** DASH: print today's schedule. The page marks the visits table data-print, so nothing else prints. A phone has no room for it. */
export function PrintScheduleButton({ label, says }: { label: string; /** The whole name, for a screen reader. */ says: string }) {
  return (
    <Button onClick={() => window.print()} aria-label={says} className="max-sm:hidden">
      <Printer aria-hidden />
      {label}
    </Button>
  );
}
