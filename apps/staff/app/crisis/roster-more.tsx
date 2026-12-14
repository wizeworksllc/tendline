"use client";

import { useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";

/**
 * CRISIS-01: on a phone the roster shows the shift on now and the next one;
 * this opens the rest of the week in place. From 32rem of roster every card
 * shows and the button hides. Cards marked to wait carry
 * `group-data-[open]/roster:block`.
 */
export function RosterMore({ count, children }: { count: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { t } = useWords();
  const w = t.office.crisis;
  return (
    <div className="group/roster flex flex-col gap-3" data-open={open ? "" : undefined}>
      {children}
      {count > 2 && (
        <Button className="self-start @lg:hidden" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? w.showLess : w.seeWeek(count)}
        </Button>
      )}
    </div>
  );
}
