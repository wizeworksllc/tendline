"use client";

import { useState } from "react";
import { Button } from "@wizeworks/silicaui-react";

/**
 * CRISIS-01 (F16): a short list with the rest behind one button, opened in
 * place. Rows that wait carry `hidden group-data-[open]/more:flex` (and
 * `lg:flex` when a computer shows them all; then `wide` hides the button there).
 */
export function MoreToggle({ count, show, more, less, wide, children }: { count: number; show: number; more: string; less: string; wide?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="group/more flex flex-col gap-2" data-open={open ? "" : undefined}>
      {children}
      {count > show && (
        <Button size="sm" className={`self-start${wide ? " lg:hidden" : ""}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? less : more}
        </Button>
      )}
    </div>
  );
}
