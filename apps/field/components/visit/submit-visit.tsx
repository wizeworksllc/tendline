"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@wizeworks/silicaui-react";
import { VISIT_OPEN_STATUSES, type VisitStatus, type VisitSummary } from "@tendline/contracts";
import { ConsequenceDialog, type ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { CircleCheck, Download, Send } from "@tendline/ui/icons";
import { SidePanelFoot, useSidePanel } from "@tendline/ui/side-panel";
import { useWords } from "@/components/lang";
import { useLogSaving } from "@/components/service-logs/log-panel";
import { clientName } from "@/lib/format";
import { flushLog } from "@/lib/log-flush";
import { failedWords, withDeadline } from "@/lib/settle";
import { submitImpact, submitVisit } from "@/app/visits/[id]/note/actions";

type Visit = Pick<VisitSummary, "id" | "client" | "status" | "checkOut">;

/**
 * D-127, VISIT-09, D-148: the foot of a service log. Submit visit sends the
 * log, the billable record, to review, or approves it on its own (APPR-01). It
 * never needs the note. The dialog first says what submitting changes, from
 * the API. Then the panel stays, says what happened and shows the log as sent.
 * An approved log has its PDF here.
 */
export function SubmitVisit({ visit }: { visit: Visit }) {
  const router = useRouter();
  const { t, f } = useWords();
  const w = t.submit;
  const { leave } = useSidePanel();
  const [saving] = useLogSaving();
  const [confirming, setConfirming] = useState(false);
  const [impact, setImpact] = useState<ConsequenceLine[] | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [submitting, startSubmitting] = useTransition();
  // What this panel just did: the log refreshes around it, and the words must stay.
  const [sent, setSent] = useState<VisitStatus | null>(null);

  // A visit can be submitted from in progress or sent back.
  const open = (VISIT_OPEN_STATUSES as readonly VisitStatus[]).includes(visit.status) && sent === null;
  const approved = visit.status === "approved" || visit.status === "billed" || visit.status === "locked";

  async function ask() {
    setImpact(null);
    setConfirmError(null);
    // VISIT-27: submitting locks what was written, so the last words are saved first.
    const written = await flushLog(visit.id);
    // The log marks what is empty and takes the person there.
    if (written === "missing") return;
    setConfirming(true);
    if (written === "failed") {
      setConfirmError(w.detailsNotSaved);
      return;
    }
    try {
      const result = await submitImpact(visit.id);
      if (result.lines) setImpact(result.lines);
      else setConfirmError(result.error);
    } catch {
      setConfirmError(w.impactFailed);
    }
  }

  function submit() {
    setConfirmError(null);
    startSubmitting(async () => {
      // PLAT-08: a submit that never answers, or a release mid-submit, still comes back with a message.
      const result = await withDeadline(submitVisit(visit.id)).catch((e: unknown) => ({ visit: null, error: failedWords(e, t.outbox) }));
      if (result.visit === null) {
        setConfirmError(result.error);
        return;
      }
      setConfirming(false);
      setSent(result.visit.status);
      // The log and the list behind it now read as sent.
      router.refresh();
    });
  }

  if (open) {
    return (
      <>
        <SidePanelFoot start={<span role="status" className="text-sm text-secondary">{!visit.checkOut ? w.needsCheckOut : saving.state === "saving" ? t.note.saving : saving.state === "saved" ? w.detailsSaved(f.clock(saving.at)) : null}</span>}>
          {visit.checkOut && (
            <Button color="primary" className="max-sm:min-h-11" onClick={() => void ask()} disabled={submitting}>
              <Send aria-hidden />
              {w.submit}
            </Button>
          )}
        </SidePanelFoot>
        <ConsequenceDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={w.confirmTitle(clientName(visit.client))}
          lines={impact}
          error={confirmError}
          loadingLabel={w.impactLoading}
          confirmLabel={w.submit}
          pendingLabel={w.submitting}
          cancelLabel={w.keepEditing}
          pending={submitting}
          onConfirm={submit}
        />
      </>
    );
  }
  if (!sent && !approved) return null;
  return (
    <SidePanelFoot
      start={
        sent && (
          <p role="status" className="flex min-w-0 items-start gap-2 text-sm">
            <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
            <span>
              <span className="font-semibold">{sent === "approved" ? w.approvedTitle : w.sentTitle}. </span>
              {sent === "approved" ? w.approvedText : w.sentText}
            </span>
          </p>
        )
      }
    >
      {approved && (
        // A file, not a page: a plain link with Silica's button class, so the browser downloads it.
        <a href={`/visits/${visit.id}/service-log/pdf`} className="btn max-sm:min-h-11">
          <Download aria-hidden />
          {t.serviceLogs.downloadPdf}
        </a>
      )}
      {sent && <Button color="primary" className="max-sm:min-h-11" onClick={leave}>{t.checkout.close}</Button>}
    </SidePanelFoot>
  );
}
