"use client";

import { PageNote } from "@tendline/ui/page-note";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Button, Card, Checkbox, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { hoursWords } from "@tendline/i18n";
import { guardAction } from "@tendline/ui/app-updated";
import { Check } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel, type Tone } from "@/components/state-label";
import { initialFormState } from "@/lib/form-state";
import { approveManyTime } from "./actions";

export interface ApproveRow {
  id: string;
  kind: string;
  /** Whose it is, where the list is not by person. */
  who?: string | null;
  /** "Fri, Dec 18, 12:00 to 12:45 PM · Adrian S." */
  line: string;
  length: string;
  href: string;
  current: boolean;
  /** The row's name for a screen reader, and for its tick box. */
  label: string;
  state?: { text: string; tone: Tone } | null;
  /** Why it was sent back, under the line. */
  note?: string | null;
}

export interface ApproveGroup {
  id: string;
  /** Null: the entries of everyone in one run. */
  name: string | null;
  /** "Team of Marisol Vega" or "The office approves". */
  aside: string;
  rows: ApproveRow[];
}

/**
 * TIME-03 (D-103): the entries to decide on, by person. Each row opens the
 * entry beside the list (D-64). With `select`, each row has a tick box, and the
 * ticked ones approve together with one press.
 */
export function ApproveList({ groups, select }: { groups: ApproveGroup[]; select: boolean }) {
  const { lang } = useWords();
  const w = hoursWords(lang).office;
  const all = groups.flatMap((g) => g.rows.map((r) => r.id));
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [state, action, pending] = useActionState(guardAction(approveManyTime), initialFormState);
  // Once approved, the ticked rows leave the list: start again with none.
  useEffect(() => {
    if (state.saved) setTicked(new Set());
  }, [state.saved]);
  const chosen = all.filter((id) => ticked.has(id));
  const toggle = (id: string, on: boolean) =>
    setTicked((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const allOn = chosen.length === all.length && all.length > 0;

  return (
    <Card className="overflow-hidden">
      {select && (
        <form action={action} className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b border-base-300 bg-base-200 px-(--card-edge) py-2.5">
          <label className="flex min-h-11 items-center gap-3">
            <Checkbox
              color="primary"
              checked={allOn}
              ref={(el) => {
                if (el) el.indeterminate = chosen.length > 0 && !allOn;
              }}
              onChange={(e) => setTicked(e.target.checked ? new Set(all) : new Set())}
            />
            <span className={chosen.length ? "font-semibold" : "text-secondary"}>{chosen.length ? w.selectedN(chosen.length) : w.selectAll}</span>
          </label>
          {chosen.length > 0 && (
            <span className="ms-auto flex gap-2">
              {chosen.map((id) => <input key={id} type="hidden" name="id" value={id} />)}
              <Button type="button" onClick={() => setTicked(new Set())}>{w.clear}</Button>
              <Button type="submit" color="primary" loading={pending}>
                <Check aria-hidden />
                {w.approveN(chosen.length)}
              </Button>
            </span>
          )}
          {state.error && <PageNote role="alert" color="error" className="basis-full">{state.error}</PageNote>}
        </form>
      )}
      {groups.map((g) => (
        <section key={g.id} aria-labelledby={g.name ? `who-${g.id}` : undefined}>
          {g.name && (
            <div className="flex flex-wrap items-center justify-between gap-x-3 border-b border-base-300 px-(--card-edge) pt-4 pb-2">
              <span className="flex items-center gap-3">
                <PersonAvatar name={g.name} photoId={null} size="sm" label={false} className="flex-none" />
                <Heading id={`who-${g.id}`} level={3} size={6}>{g.name}</Heading>
              </span>
              <span className="text-sm text-secondary">{g.aside}</span>
            </div>
          )}
          <List>
            {g.rows.map((r) => (
              <ListRow
                key={r.id}
                aria-current={r.current ? "true" : undefined}
                className={`row-link-host min-h-16 items-center gap-3 border-b border-base-300 px-(--card-edge) py-2.5 last:border-b-0 ${r.current ? "bg-primary/10" : ""}`}
              >
                {select && (
                  <Checkbox
                    color="primary"
                    className="row-link-over"
                    aria-label={w.select(r.label)}
                    checked={ticked.has(r.id)}
                    onChange={(e) => toggle(r.id, e.target.checked)}
                  />
                )}
                {r.who && <PersonAvatar name={r.who} photoId={null} size="sm" label={false} className="flex-none" />}
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  {r.who && <span className="font-semibold">{r.who}</span>}
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <Link href={r.href} scroll={false} aria-label={r.label} className="row-link font-semibold text-base-content no-underline">
                      {r.kind}
                    </Link>
                    {r.state && <StateLabel text={r.state.text} tone={r.state.tone} size="sm" />}
                  </span>
                  <span className="text-sm text-secondary">{r.line}</span>
                  {r.note && <span className="line-clamp-2 text-sm">{r.note}</span>}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{r.length}</span>
              </ListRow>
            ))}
          </List>
        </section>
      ))}
    </Card>
  );
}
