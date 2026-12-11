"use client";

import { useState, useTransition } from "react";
import { ConsequenceDialog, type ConsequenceLine } from "@tendline/ui/consequence-dialog";

/**
 * A button that asks first and lists what changes, when the effects are known
 * without asking the server (components.md: ConsequenceDialog). `run` returns
 * why it was refused, or null; on success it usually redirects.
 */
export function ConfirmButton({
  trigger,
  title,
  lines,
  confirmLabel,
  pendingLabel,
  cancelLabel,
  run,
}: {
  trigger: (open: () => void) => React.ReactNode;
  title: string;
  lines: ConsequenceLine[];
  confirmLabel: string;
  pendingLabel: string;
  cancelLabel: string;
  run: () => Promise<string | null>;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      {trigger(() => {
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
