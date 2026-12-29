import { List, ListRow } from "@wizeworks/silicaui-react";
import type { CrisisCall } from "@tendline/contracts";
import { initials } from "@tendline/ui";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/next-card";
import { clientName, fullName } from "@/lib/format";

/** CRISIS-02, CRISIS-04: calls the reader took: who it was about, when, and how its next step stands. `whole`: with how it ended and what happened. */
export function CallRows({ calls, today, words: { t, f, terms }, whole = false }: { calls: CrisisCall[]; today: string; words: Words; whole?: boolean }) {
  return (
    <List>
      {calls.map((k) => {
        const kind = terms.followUpKind[k.followUp.kind];
        return (
          <ListRow key={k.id} className="items-start gap-3 px-0 py-3">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              {/* CLIENT-01: the name the reader may see, as the API marked it. */}
              <span className="font-semibold">{k.client.named ? clientName(k.client) : initials(null, fullName(k.client))}</span>
              <span className="text-sm text-secondary">{[f.label(f.dayTime(k.receivedAt, today)), k.minutes !== null && f.duration(k.minutes)].filter(Boolean).join(", ")}</span>
              {whole && (
                <>
                  <span>{[terms.crisisOutcome[k.outcome], ...k.concerns.map((c) => terms.crisisConcern[c])].join(", ")}</span>
                  <span className="line-clamp-3 max-w-prose text-secondary">{k.situation}</span>
                </>
              )}
            </span>
            {k.followUp.kind !== "none" && <StateLabel text={k.followUp.doneOn ? t.crisis.followUpDone(kind) : kind} tone={k.followUp.doneOn ? "ok" : "warning"} />}
          </ListRow>
        );
      })}
    </List>
  );
}
