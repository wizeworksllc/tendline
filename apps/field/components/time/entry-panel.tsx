import Link from "next/link";
import { Card, CardBody, Heading, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { TimeEntry } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { Pencil } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";
import { shortName } from "@/lib/format";
import { entryState } from "./hours-list";

/**
 * TIME-01, TIME-03 (D-101): one entry of other work. Who approves it, or who
 * approved it; Change until it is approved. Paid time can't change.
 */
export function EntryPanel({ entry: e, supervisor, changeHref, words }: { entry: TimeEntry; supervisor: string | null; changeHref: string; words: Words }) {
  const { lang, t, f } = words;
  const w = t.travel;
  const h = hoursWords(lang).time;
  const state = entryState(e, words);
  const canChange = e.status !== "approved" && !e.paid;
  const line = e.paid ? w.paidText : e.status === "approved" && e.decided ? h.approvedBy(e.decided.by?.name ?? null, f.shortDay(e.decided.on)) : w.approvesIt(supervisor);
  const dim = <span className="text-secondary">{w.notWritten}</span>;
  return (
    <Card>
      <CardBody className="gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <Heading level={2} size={4}>{timeKindName(e.kind, lang)}</Heading>
              <StateLabel text={state.text} tone={state.tone} />
            </span>
            <span>{`${f.label(f.longDay(e.day))}, ${f.clockRange(e.start, e.end)}`}</span>
            <span className="text-sm text-secondary">{line}</span>
          </div>
          {canChange && (
            <Link href={changeHref} className="btn">
              <Pencil aria-hidden />
              {w.change}
            </Link>
          )}
        </div>
        <MetadataList className="grid-cols-1 gap-x-6 sm:grid-cols-[max-content_1fr] [&_.metadata-list-value]:text-start">
          <MetadataItem label={w.length}>{f.duration(e.minutes)}</MetadataItem>
          <MetadataItem label={h.client}>{e.client ? shortName(e.client.name) : <span className="text-secondary">{w.noIndividual}</span>}</MetadataItem>
          <MetadataItem label={h.note}>{e.note ? <span className="whitespace-pre-line">{e.note}</span> : dim}</MetadataItem>
        </MetadataList>
      </CardBody>
    </Card>
  );
}
