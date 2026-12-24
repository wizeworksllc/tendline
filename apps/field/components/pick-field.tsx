"use client";

import { useId } from "react";
import { Combobox, FieldStatus, Label } from "@wizeworks/silicaui-react";
import { OptionalMark } from "./optional-mark";

export interface PickItem {
  value: string;
  label: string;
}

/** A long list, staff or individuals, typed to find (components.md: Combobox). */
export function PickField({ label, items, value, onPick, placeholder, empty, optional = false, error, size = "lg" }: { label: string; items: PickItem[]; value: string; onPick: (value: string) => void; placeholder: string; empty: string; optional?: boolean; error?: string | undefined; size?: "md" | "lg" }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label id={id} className="font-semibold">
        {label} {optional && <OptionalMark />}
      </Label>
      <Combobox
        items={items}
        value={items.find((i) => i.value === value) ?? null}
        onValueChange={(next) => onPick((next as PickItem | null)?.value ?? "")}
        placeholder={placeholder}
        emptyMessage={empty}
        clearable={optional}
        size={size}
        aria-labelledby={id}
      />
      {error && <FieldStatus status="error" attached={false}>{error}</FieldStatus>}
    </div>
  );
}
