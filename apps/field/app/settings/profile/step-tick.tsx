"use client";

import { useState, useTransition } from "react";
import { Checkbox } from "@wizeworks/silicaui-react";
import { guardAppUpdated } from "@tendline/ui/app-updated";
import { useWords } from "@/components/lang";
import { tickStep } from "./actions";

/** STAFF-06: the box on one of the person's own steps. It saves at once; a step the office ticks is locked. */
export function StepTick({ itemId, title, done, disabled }: { itemId: string; title: string; done: boolean; disabled: boolean }) {
  const { t } = useWords();
  const [checked, setChecked] = useState(done);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  return (
    <span className="flex flex-col gap-1">
      <Checkbox
        color="primary"
        aria-label={t.people.checklists.tick(title)}
        checked={checked}
        disabled={disabled || pending}
        onChange={(e) => {
          const next = e.target.checked;
          setChecked(next);
          setFailed(false);
          start(async () => {
            const ok = await tickStep(itemId, next).catch((err: unknown) => {
              guardAppUpdated(err);
              return false;
            });
            if (!ok) {
              setChecked(!next);
              setFailed(true);
            }
          });
        }}
      />
      {failed && <span role="alert" className="text-sm text-error">{t.settings.notSaved}</span>}
    </span>
  );
}
