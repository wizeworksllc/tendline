"use client";

import { Card, CardBody, Heading, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { NoteAnswers, NoteField } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { answered } from "@/lib/note";

/** A signed or closed note, as text to read rather than greyed-out boxes. */
export function ReadOnlyNote({ fields, answers, title }: { fields: NoteField[]; answers: NoteAnswers; title?: string }) {
  const { t } = useWords();
  return (
    <Card>
      <CardBody>
        {title && <Heading level={2} size={6}>{title}</Heading>}
        <MetadataList layout="stack">
          {fields.map((f) => {
            const a = answers[f.key];
            return (
              <MetadataItem key={f.key} label={f.label} className={answered(a) ? "whitespace-pre-line" : "text-secondary"}>
                {!answered(a)
                  ? t.note.noAnswer
                  : Array.isArray(a)
                    ? a.length ? a.join(", ") : f.kind === "plan_steps" ? t.note.noneUsed : t.note.noneSeen
                    : typeof a === "boolean"
                      ? a ? t.note.yes : t.note.no
                      : typeof a === "number"
                        ? <span className="font-mono">{a}</span>
                        : a}
              </MetadataItem>
            );
          })}
        </MetadataList>
      </CardBody>
    </Card>
  );
}
