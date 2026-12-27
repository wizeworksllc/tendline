"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useState, useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import type { ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { consoleWords } from "@tendline/i18n";
import { approve, decline, endAccess, openAgency, withdraw } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";

const w = consoleWords.breakGlass;

/**
 * The second operator's answer to a waiting request, the asker's withdrawal of
 * it, or the end of running support access. The API refuses anyone who may
 * not; the buttons only show to operators who may.
 */
export function RequestActions({
  id,
  title,
  lines,
  canDecide,
  canEnd,
  canOpen = false,
  canWithdraw = false,
  tenantName,
  endTitle,
}: {
  id: string;
  /** The question, with the agency named: "Suspend Riverbend Care?" */
  title: string;
  lines: ConsequenceLine[];
  canDecide: boolean;
  canEnd: boolean;
  /** TEN-10: the operator who holds a running grant can open the agency's staff app. */
  canOpen?: boolean;
  /** TEN-10: the operator who asked can take back a request nobody has answered. */
  canWithdraw?: boolean;
  /** The agency's name, for the withdraw question. */
  tenantName: string;
  endTitle: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [opening, startOpen] = useTransition();
  if (!canDecide && !canEnd && !canOpen && !canWithdraw) return null;
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap gap-2">
        {canDecide && (
          <>
            <ConfirmButton
              trigger={(open) => <Button size="sm" onClick={open}>Approve…</Button>}
              title={title}
              lines={lines}
              confirmLabel="Approve"
              pendingLabel="Approving…"
              cancelLabel="Cancel"
              run={() => approve(id)}
            />
            <Button
              size="sm"
              loading={pending}
              onClick={() =>
                start(async () => {
                  setError(await decline(id));
                })
              }
            >
              Decline
            </Button>
          </>
        )}
        {canWithdraw && (
          <ConfirmButton
            trigger={(open) => <Button size="sm" onClick={open}>{w.withdraw}</Button>}
            title={w.withdrawTitle(tenantName)}
            lines={[...w.withdrawLines]}
            confirmLabel={w.withdrawConfirm}
            pendingLabel={w.withdrawPending}
            cancelLabel={w.withdrawKeep}
            run={() => withdraw(id)}
          />
        )}
        {canOpen && (
          <Button
            size="sm"
            loading={opening}
            onClick={() =>
              startOpen(async () => {
                const got = await openAgency(id);
                if ("url" in got) window.location.assign(got.url);
                else setError(got.error);
              })
            }
          >
            Open the agency
          </Button>
        )}
        {canEnd && (
          <ConfirmButton
            trigger={(open) => <Button size="sm" onClick={open}>End access now…</Button>}
            title={endTitle}
            lines={[
              { tone: "main", result: "Access ends now", detail: "Not at its set time. The agency's audit log records who ended it." },
              { tone: "none", result: "The record stays", detail: "The request, its reason and its end stay in the history on this page." },
            ]}
            confirmLabel="End access"
            pendingLabel="Ending…"
            cancelLabel="Keep it running"
            run={() => endAccess(id)}
          />
        )}
      </div>
      {error && <PageNote role="alert" color="error">{error}</PageNote>}
    </div>
  );
}
