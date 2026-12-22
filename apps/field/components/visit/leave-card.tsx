import Link from "next/link";
import { Button, Card, CardBody, List } from "@wizeworks/silicaui-react";
import type { MyVisit, IndividualNotePage } from "@tendline/contracts";
import { CardHead } from "@/components/card-head";
import { ROWS_SHOWN } from "@/components/today/side-cards";
import type { Words } from "@/components/today/top-card";
import { progress } from "@/lib/note";
import { FactRow } from "./check-rows";

/**
 * VISIT-22: what still waits at check-out: each goal and behavior with nothing
 * recorded, and the note. Nothing here stops the check-out. Draws nothing when
 * the visit has neither.
 */
export function LeaveCard({ mine, note, words: { t }, className = "" }: { mine: MyVisit; note: IndividualNotePage | null; words: Words; className?: string }) {
  const w = t.checkout.leave;
  const visit = `/visits/${mine.visit.id}`;
  const missing = [
    ...mine.goals.filter((g) => !g.taken).map((g) => ({ key: g.goal.id, name: g.goal.name })),
    ...mine.behaviors.filter((b) => !b.count && !b.seconds).map((b) => ({ key: b.behavior, name: b.behavior })),
  ];
  const answers = note?.template && !note.lock ? progress(note.template.fields, note.note?.answers ?? {}, note) : null;
  const noteLeft = answers !== null && answers.done < answers.of;
  const records = mine.goals.length + mine.behaviors.length > 0;
  if (!records && !answers) return null;
  const left = missing.length + (noteLeft ? 1 : 0);
  return (
    <Card className={className}>
      <CardBody className="gap-1">
        <CardHead title={w.title} count={left || undefined} />
        <List>
          {records && !missing.length && <FactRow tone="ok" title={w.allRecorded} text={w.allRecordedText} />}
          {missing.slice(0, ROWS_SHOWN).map((x) => (
            <FactRow
              key={x.key}
              tone="wait"
              title={x.name}
              text={w.notRecorded}
              action={<Button render={<Link href={`${visit}?tab=record`} />} aria-label={w.recordOne(x.name)}>{w.record}</Button>}
            />
          ))}
          {answers &&
            (noteLeft ? (
              <FactRow tone="wait" title={w.note} text={w.noteLeft(answers.done, answers.of)} action={<Button render={<Link href={`${visit}?tab=note`} />}>{w.openNote}</Button>} />
            ) : (
              <FactRow tone="ok" title={w.note} text={w.noteReady} />
            ))}
        </List>
        {missing.length > ROWS_SHOWN && (
          <Link href={`${visit}?tab=record`} className="link link-hover inline-flex min-h-11 items-center self-start text-sm font-semibold text-primary">
            {w.all(missing.length)}
          </Link>
        )}
      </CardBody>
    </Card>
  );
}
