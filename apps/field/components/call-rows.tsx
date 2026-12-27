import { Card, CardBody, List, ListRow } from "@wizeworks/silicaui-react";
import { listPageWords } from "@tendline/i18n";
import { dial } from "@tendline/ui/call-for-help";
import { Phone } from "@tendline/ui/icons";
import { CardHead } from "@/components/card-head";
import { PersonAvatar } from "@/components/person-avatar";
import { PANEL_ROWS } from "@/components/home-parts";
import { RecordSection } from "@/components/record-parts";
import type { Words } from "@/components/today/top-card";
import type { CallRow } from "@/lib/individual";

/** People to ring: their initials, who they are, and a call button. */
export function CallRows({ rows, words: { t } }: { rows: CallRow[]; words: Pick<Words, "t"> }) {
  const w = t.visit.calls;
  return (
    <List>
      {rows.map((c) => (
        <ListRow key={c.key} className="min-h-14 items-center gap-3 px-0 py-2">
          <PersonAvatar name={c.name} size="sm" label={false} className="flex-none" {...(c.place ? { shape: "rounded" as const } : {})} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-semibold">{c.name}</span>
            <span className="text-sm text-secondary">{c.who}</span>
            {c.email && <a href={`mailto:${c.email}`} className="link link-primary inline-flex min-h-11 items-center self-start text-sm lg:min-h-0">
                <span className="wrap-anywhere">
                  {c.email.split("@")[0]}
                  <wbr />@{c.email.split("@")[1]}
                </span>
              </a>
            }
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
  const more = all && total > PANEL_ROWS ? { href: all, link: words.t.visit.calls.all(total) } : {};
  return (
    <Card className={className}>
      <CardBody className="gap-1">
        <CardHead title={title} {...more} />
        <CallRows rows={all ? rows.slice(0, PANEL_ROWS) : rows} words={words} />
      </CardBody>
    </Card>
  );
}

/** D-161: who to call, beside a record's lists, its heading over the card like theirs. `all`: where everyone is; left out, every row shows. */
export function CallsSection({ rows, all, total = rows.length, words }: { rows: CallRow[]; all?: string; total?: number; words: Pick<Words, "t" | "lang"> }) {
  if (!rows.length) return null;
  return (
    <RecordSection id="calls" title={words.t.visit.calls.title} all={all && total > PANEL_ROWS ? { href: all, label: listPageWords(words.lang).record.seeAll(total) } : null} card={false}>
      <Card>
        <CardBody className="py-2">
          <CallRows rows={all ? rows.slice(0, PANEL_ROWS) : rows} words={words} />
        </CardBody>
      </Card>
    </RecordSection>
  );
}
