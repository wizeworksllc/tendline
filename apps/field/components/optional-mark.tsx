"use client";

import { useWords } from "@/components/lang";

/**
 * PLAT-08: "(optional)" after a field's label, the same on every field screen:
 * the label keeps its own weight, the mark is muted and normal weight.
 * Write it inside the label: `<FieldLabel>{label} <OptionalMark /></FieldLabel>`.
 */
export function OptionalMark() {
  const { t } = useWords();
  return <span className="font-normal text-secondary">{t.optional}</span>;
}
