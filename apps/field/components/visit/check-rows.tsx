import type { ReactNode } from "react";
import { Card, CardBody, List, ListRow } from "@wizeworks/silicaui-react";
import { AlertTriangle, CircleCheck, CircleDashed } from "@tendline/ui/icons";
import { CardHead } from "@/components/card-head";
import { StateLabel } from "@/components/state-label";
import type { CheckRow } from "@/lib/check-rows";

const ICONS = {
  ok: <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />,
  warning: <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />,
  wait: <CircleDashed aria-hidden className="mt-0.5 size-5 shrink-0 text-secondary" />,
};

/** One fact with its mark, the line under it, and what to do about it: beside it, or under it when `under`. */
export function FactRow({ tone, title, text, action, under = false }: { tone: CheckRow["tone"]; title: string; text?: string; action?: ReactNode; under?: boolean }) {
  return (
    <ListRow className="items-start gap-3 px-0 py-3">
      {ICONS[tone]}
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span className="font-semibold">{title}</span>
        {text && <span className="text-sm text-secondary">{text}</span>}
        {under && action && <span className="pt-2">{action}</span>}
      </span>
      {!under && action}
    </ListRow>
  );
}

/**
 * VISIT-22: the checks in one card, the same before check-in and at check-out.
 * The badge says how they stand in two words, once nothing is still waiting.
 */
export function CheckCard({ title, rows, words, retry, className = "" }: { title: string; rows: CheckRow[]; words: { pass: string; review: (n: number) => string }; retry?: ReactNode; className?: string }) {
  const bad = rows.filter((r) => r.tone === "warning").length;
  const waiting = rows.some((r) => r.tone === "wait");
  return (
    <Card className={className}>
      <CardBody className="gap-1">
        <CardHead title={title}>{bad > 0 ? <StateLabel text={words.review(bad)} tone="warning" /> : !waiting && <StateLabel text={words.pass} tone="ok" />}</CardHead>
        <List>
          {rows.map((r) => (
            <FactRow key={r.key} tone={r.tone} title={r.title} text={r.text} action={r.retry && retry} under />
          ))}
        </List>
      </CardBody>
    </Card>
  );
}
