"use client";

import { useId } from "react";
import { CardBody, SelectableCard } from "@wizeworks/silicaui-react";
import { Circle, CircleDot } from "../../icons";

/** D-148: one choice of a few, side by side, each in its own box. Put it inside a Fieldset that names the question. */
export function ChoicePills({ options, value, onChange }: { options: readonly string[]; value: string | undefined; onChange: (v: string) => void }) {
  const name = useId();
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <SelectableCard key={o} name={name} value={o} checked={value === o} onChange={() => onChange(o)} className="w-auto">
          <CardBody className="min-h-10 flex-row items-center gap-2 px-3.5 py-1.5">
            {value === o ? <CircleDot aria-hidden className="size-4 shrink-0 text-primary" /> : <Circle aria-hidden className="size-4 shrink-0 text-secondary" />}
            {o}
          </CardBody>
        </SelectableCard>
      ))}
    </div>
  );
}
