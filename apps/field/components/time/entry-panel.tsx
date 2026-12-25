import Link from "next/link";
import { Alert } from "@wizeworks/silicaui-react";
import type { TimeEntry } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { Pencil } from "@tendline/ui/icons";
import { SidePanelBody, SidePanelFoot, SidePanelRows, SidePanelSection } from "@tendline/ui/side-panel";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";
import { ViewPanel } from "@/components/view-panel";
import { shortName } from "@/lib/format";
import { entryFormHref, timeHref } from "@/lib/time";
import { entryState } from "./hours-list";

/**
 * TIME-01, TIME-03 (D-101, D-152): one entry of other work, in the side panel. Who approves it, or who
 * approved it; Change until it is approved. Paid time can't change. `week` as the address says it.
 */
export function EntryPanel({ entry: e, supervisor, week, words }: { entry: TimeEntry; supervisor: string | null; week: string | null; words: Words }) {
  const { lang, t, f } = words;
  const w = t.travel;
  const h = hoursWords(lang).time;
  const state = entryState(e, words);
  const canChange = e.status !== "approved" && !e.paid;
  const line = e.paid ? w.paidText : e.status === "approved" && e.decided ? h.approvedBy(e.decided.by?.name ?? null, f.shortDay(e.decided.on)) : w.approvesIt(supervisor);
  const quiet = (text: string) => <span className="text-secondary">{text}</span>;
  return (
    <ViewPanel path={`/time/${e.id}`} back={timeHref(week)} title={timeKindName(e.kind, lang)} badge={<StateLabel text={state.text} tone={state.tone} />} sub={`${f.label(f.longDay(e.day))}, ${f.clockRange(e.start, e.end)}`}>
      <SidePanelBody>
        {e.status === "sent_back" && e.decided?.note && <Alert color="warning" variant="soft">{`“${e.decided.note}”`}</Alert>}
        <p className="text-secondary">{line}</p>
        <SidePanelRows
          rows={[
            { label: w.length, value: f.duration(e.minutes) },
            { label: h.client, value: e.client ? shortName(e.client.name) : quiet(w.noIndividual) },
          ]}
        />
        <SidePanelSection title={h.note}>{e.note ? <p className="whitespace-pre-line break-words">{e.note}</p> : quiet(w.notWritten)}</SidePanelSection>
      </SidePanelBody>
      {canChange && (
        <SidePanelFoot>
          <Link href={entryFormHref(e.id, week)} scroll={false} className="btn btn-primary">
            <Pencil aria-hidden />
            {w.change}
          </Link>
        </SidePanelFoot>
      )}
    </ViewPanel>
  );
}
