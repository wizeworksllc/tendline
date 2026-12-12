"use client";

import { Button } from "@wizeworks/silicaui-react";
import { Printer } from "@tendline/ui/icons";

/** DASH: print today's schedule. The page marks the visits table data-print, so nothing else prints. */
export function PrintScheduleButton({ label }: { label: string }) {
  return (
    <Button onClick={() => window.print()}>
      <Printer aria-hidden />
      {label}
    </Button>
  );
}
