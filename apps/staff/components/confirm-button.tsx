"use client";

import { useState, useTransition } from "react";
import { ConsequenceDialog, type ConsequenceLine } from "@tendline/ui/consequence-dialog";

/**
 * A button that asks first and lists what changes, when the effects are known
 * without asking the server (components.md: ConsequenceDialog). `run` returns
 * why it was refused, or null; on success it usually redirects.
 *
 * With no trigger, the caller opens it (open, onOpenChange): from a More menu
 * item, which closes before the dialog opens.
 */
export function ConfirmButton({
  trigger,
  title,
  lines,
  confirmLabel,
  pendingLabel,
  cancelLabel,
  run,
  open: controlled,
  onOpenChange,
}: {
  trigger?: (open: () => void) => React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  lines: ConsequenceLine[];
  confirmLabel: string;
  pendingLabel: string;
  cancelLabel: string;
  run: () => Promise<string | null>;
}) {
  const [own, setOwn] = useState(false);
  const open = controlled ?? own;
  const setOpen = (next: boolean) => (onOpenChange ?? setOwn)(next);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      {trigger?.(() => {
        setError(null);
        setOpen(true);
      })}
      <ConsequenceDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        lines={lines}
        error={error}
        confirmLabel={confirmLabel}
        pendingLabel={pendingLabel}
        cancelLabel={cancelLabel}
        loadingLabel=""
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const refused = await run();
            if (refused) setError(refused);
            else setOpen(false);
          })
        }
      />
    </>
  );
}
