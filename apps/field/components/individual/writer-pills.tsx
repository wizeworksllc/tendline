"use client";

import { useRouter } from "next/navigation";
import { Filter, FilterItem } from "@wizeworks/silicaui-react";
import { NOTE_WRITERS, type NoteWriter } from "@tendline/contracts";
import { useWords } from "@/components/lang";

/** VISIT-20: everyone's visits, or the reader's own. The choice lives in the address. */
export function WriterPills({ base, who }: { base: string; who: NoteWriter }) {
  const router = useRouter();
  const w = useWords().t.clients.visits;
  return (
    <Filter aria-label={w.show} color="primary" value={who} showReset={false} onValueChange={(v) => v && router.push(v === "mine" ? `${base}?who=mine` : base, { scroll: false })}>
      {NOTE_WRITERS.map((v) => (
        <FilterItem key={v} value={v}>{w.who[v]}</FilterItem>
      ))}
    </Filter>
  );
}
