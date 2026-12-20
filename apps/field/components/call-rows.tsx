import { Card, CardBody, List, ListRow } from "@wizeworks/silicaui-react";
import { dial } from "@tendline/ui/call-for-help";
import { Phone } from "@tendline/ui/icons";
import { CardHead } from "@/components/card-head";
import { ROWS_SHOWN } from "@/components/today/side-cards";
import type { Words } from "@/components/today/top-card";
import type { CallRow } from "@/lib/individual";

/** People to ring: who they are, and a call button. */
export function CallRows({ rows, words: { t } }: { rows: CallRow[]; words: Pick<Words, "t"> }) {
  const w = t.visit.calls;
  return (
    <List>
      {rows.map((c) => (
        <ListRow key={c.key} className="min-h-14 items-center gap-3 px-0 py-2">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-semibold">{c.name}</span>
            <span className="text-sm text-secondary">{c.who}</span>
          </span>
          {c.phone && (
            <a href={dial(c.phone)} aria-label={w.call(c.name)} title={w.call(c.name)} className="btn btn-square">
              <Phone aria-hidden />
            </a>
          )}
        </ListRow>
      ))}
    </List>
  );
}

/** The same on a card. `all`: where everyone is, so the card shows only the first few; `total`: how many are there. Left out, it shows every row. */
export function CallsCard({ title, rows, all, total = rows.length, words, className = "" }: { title: string; rows: CallRow[]; all?: string; total?: number; words: Pick<Words, "t">; className?: string }) {
  if (!rows.length) return null;
  const more = all && total > ROWS_SHOWN ? { href: all, link: words.t.visit.calls.all(total) } : {};
  return (
    <Card className={className}>
      <CardBody className="gap-1">
        <CardHead title={title} {...more} />
        <CallRows rows={all ? rows.slice(0, ROWS_SHOWN) : rows} words={words} />
      </CardBody>
    </Card>
  );
}
