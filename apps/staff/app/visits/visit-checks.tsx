import { List, ListColGrow, ListRow } from "@wizeworks/silicaui-react";
import { VISIT_CHECK_FLAGS, VISIT_CHECKS, type VisitCheck, type VisitDetail, type VisitFlag } from "@tendline/contracts";
import { StateLabel, type Tone } from "@/components/state-label";
import { flagDetail } from "@/lib/visits";
import { getWords } from "@/lib/lang";
import { words } from "@/lib/words";

const CHECKED: readonly string[] = VISIT_CHECKS.flatMap((c) => VISIT_CHECK_FLAGS[c]);

/** Where one check stands. Checks run at check-in; the visit's length is checked at check-out. */
function checkState(check: VisitCheck, v: VisitDetail): { text: string; tone: Tone; failed: VisitFlag[] } {
  const failed = v.flags.filter((f) => VISIT_CHECK_FLAGS[check].includes(f.code));
  if (failed[0]) return { text: words.visitFlag[failed[0].code], tone: "warning", failed };
  if (v.status === "cancelled") return { text: "Not run", tone: "muted", failed };
  if (!v.checkIn) return { text: "Runs at check-in", tone: "muted", failed };
  if (check === "time" && !v.checkOut) return { text: "On time so far", tone: "ok", failed };
  // VISIT-10: at a facility the location check against its address stands in for the card.
  if (check === "card" && v.checkInMethod === "site") return { text: "Not needed at a facility", tone: "ok", failed };
  return { text: "Passed", tone: "ok", failed };
}

/** VISIT-04: each check on a visit, what it looks at, and what it found. */
/** `brief` shows each check's name and result only, for a panel that already explains the flag. */
export async function VisitChecks({ visit: v, brief = false }: { visit: VisitDetail; brief?: boolean }) {
  const { lang } = await getWords();
  const otherFlags = v.flags.filter((f) => !CHECKED.includes(f.code));
  return (
    <List>
      {VISIT_CHECKS.map((check) => {
        const s = checkState(check, v);
        return (
          <ListRow key={check}>
            <ListColGrow className="flex min-w-0 flex-col gap-0.5">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="font-medium">{words.visitCheck[check]}</span>
                <StateLabel text={s.text} tone={s.tone} />
              </div>
              {!brief && <span className="text-sm text-secondary">{words.visitCheckAsks[check]}</span>}
              {!brief && s.failed.map((f) => {
                const detail = flagDetail(f, lang);
                return detail ? <span key={f.code} className="text-sm">{detail}</span> : null;
              })}
              {check === "card" && v.manualReasonCode && (
                <span className="text-sm">
                  Reason given: {words.manualReason[v.manualReasonCode]}
                  {v.manualReason && <> · “{v.manualReason}”</>}
                </span>
              )}
            </ListColGrow>
          </ListRow>
        );
      })}
      {otherFlags.map((f) => (
        <ListRow key={f.code}>
          <ListColGrow className="flex min-w-0 flex-col gap-0.5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span className="font-medium">{words.visitFlag[f.code]}</span>
              <StateLabel text="Flagged" tone="warning" />
            </div>
            {flagDetail(f, lang) && <span className="text-sm">{flagDetail(f, lang)}</span>}
          </ListColGrow>
        </ListRow>
      ))}
    </List>
  );
}
