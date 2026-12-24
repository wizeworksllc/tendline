"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { VISIT_OPEN_STATUSES, type VisitStatus, type VisitSummary } from "@tendline/contracts";
import { ConsequenceDialog, type ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { CircleCheck, Send } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { useDoneBar } from "@/components/done-bar";
import { useWords } from "@/components/lang";
import { clientName } from "@/lib/format";
import { flushLog } from "@/lib/log-flush";
import { serviceLogsHref } from "@/lib/service-logs";
import { failedWords, withDeadline } from "@/lib/settle";
import { submitImpact, submitVisit } from "@/app/visits/[id]/note/actions";

type Visit = Pick<VisitSummary, "id" | "client" | "status" | "checkOut" | "serviceLogLocation">;

/**
 * D-127, VISIT-09: Submit visit sends the visit's service log, the billable
 * record, to review, or approves it on its own (APPR-01). It never needs the
 * note. The dialog first says what submitting changes, from the API.
 *
 * `footer`: the visit after check-out. The row is the screen's footer, and
 * after submitting it says what happened and goes back to Today. `panel`: the
 * visit on Service logs (VISIT-19). Submitting says so in the bar above the
 * list and opens the next visit owed, or the list on a phone.
 */
export function SubmitVisit({ visit, panel }: { visit: Visit; panel?: { next: string | null; reviewer: string | null } }) {
  const router = useRouter();
  const { t } = useWords();
  const w = t.submit;
  const doneBar = useDoneBar();
  const [confirming, setConfirming] = useState(false);
  const [impact, setImpact] = useState<ConsequenceLine[] | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [submitting, startSubmitting] = useTransition();
  // What this screen just did: the page refreshes around it, and the words must stay.
  const [sent, setSent] = useState<VisitStatus | null>(null);

  // A visit can be submitted from in progress or sent back.
  const open = (VISIT_OPEN_STATUSES as readonly VisitStatus[]).includes(visit.status) && sent === null;

  async function ask() {
    setImpact(null);
    setConfirmError(null);
    // VISIT-27: submitting locks what was written, so the last words are saved first.
    const written = await flushLog(visit.id);
    // The cards mark what is empty and take the person there.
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
      const approved = result.visit.status === "approved";
      if (panel) {
        doneBar?.show({
          title: t.serviceLogs.submittedTitle(clientName(visit.client)),
          text: approved ? t.serviceLogs.submittedApproved : t.serviceLogs.submittedText(panel.reviewer),
          href: serviceLogsHref(approved ? "approved" : "review", { open: visit.id }),
        });
        // From 1280 px the next visit opens beside the list; on a smaller screen the list comes back.
        const wide = window.matchMedia("(min-width: 80rem)").matches;
        router.push(wide && panel.next ? serviceLogsHref("todo", { open: panel.next }) : serviceLogsHref("todo"));
        return;
      }
      setSent(result.visit.status);
      // The miles, the expenses and what was recorded close with the service log.
      router.refresh();
    });
  }

  const dialog = (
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
  );

  const row = !visit.checkOut || !visit.serviceLogLocation ? (
    <p className="text-sm text-secondary max-md:text-center">{visit.checkOut ? w.needsLocation : w.needsCheckOut}</p>
  ) : (
    <>
      <p className="text-sm text-secondary max-md:text-center">{visit.status === "sent_back" ? w.resubmitText : w.submitText}</p>
      <Button color="primary" size="lg" className="w-full md:w-auto md:px-8" onClick={() => void ask()} disabled={submitting}>
        <Send aria-hidden />
        {w.submit}
      </Button>
    </>
  );

  if (panel) {
    if (!open) return null;
    return (
      <>
        {/* From 1024 px the row ends the visit; under it, it is the screen's footer. */}
        <div className="flex items-center justify-end gap-page [&>p]:mr-auto max-lg:hidden">{row}</div>
        <div className="lg:hidden">
          <ActionFooter>{row}</ActionFooter>
        </div>
        {dialog}
      </>
    );
  }

  return (
    <>
      <ActionFooter>
        {open ? (
          row
        ) : (
          <>
            {sent && (
              <p role="status" className="flex items-start gap-2 text-sm max-md:justify-center">
                <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                <span>
                  <span className="font-semibold">{sent === "approved" ? w.approvedTitle : w.sentTitle}. </span>
                  {sent === "approved" ? w.approvedText : w.sentText}
                </span>
              </p>
            )}
            <Button render={<Link href="/" />} size="lg" className="w-full md:w-auto md:px-8">
              {t.note.backToToday}
            </Button>
          </>
        )}
      </ActionFooter>
      {dialog}
    </>
  );
}
