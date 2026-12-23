"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";
import { behaviorLast, behaviorValueText, goalTarget, goalValueText } from "@/lib/visit-record";
import { Recorder, type RecorderProps } from "./recorder";

/**
 * VISIT-21, D-140: after check-out, what was recorded, beside the visit's note.
 * Change opens the same card as during the visit, until the note is submitted. Draws nothing when the plan and
 * the goals give nothing to record.
 */
export function RecordedCard({ open, ...record }: RecorderProps & { open: boolean }) {
  const router = useRouter();
  const words = useWords();
  const { t } = words;
  const w = t.visit.record;
  const [editing, setEditing] = useState(false);
  if (!record.goals.length && !record.behaviors.length) return null;
  if (editing && open) {
    return (
      <Recorder
        {...record}
        onDone={() => {
          setEditing(false);
          router.refresh();
        }}
      />
    );
  }
  const rows = [
    ...record.goals.flatMap((g) => {
      const value = goalValueText(g, words);
      return value ? [{ key: g.goal.id, name: g.goal.name, how: goalTarget(g.goal, words), value }] : [];
    }),
    ...record.behaviors.flatMap((b) => {
      const last = behaviorLast(b.behavior, record.last, words);
      return b.count || b.seconds ? [{ key: b.behavior, name: b.behavior, how: last && w.last(last), value: behaviorValueText(b, words) }] : [];
    }),
  ];
  return (
    <Card>
      <CardBody className="gap-1">
        <div className="flex min-h-7 items-center justify-between gap-3">
          <Heading level={2} size={6}>{w.done}</Heading>
          {open && (
            <Button size="sm" className="max-lg:min-h-11" aria-label={`${w.change}: ${w.done}`} onClick={() => setEditing(true)}>
              {w.change}
            </Button>
          )}
        </div>
        {rows.length ? (
          <List>
            {rows.map((r) => (
              <ListRow key={r.key} className="items-center gap-4 px-0 py-2.5">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold">{r.name}</span>
                  {r.how && <span className="text-sm text-secondary">{r.how}</span>}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{r.value}</span>
              </ListRow>
            ))}
          </List>
        ) : (
          <p className="text-sm text-secondary">{w.nothing}</p>
        )}
      </CardBody>
    </Card>
  );
}
