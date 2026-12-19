"use client";

import { useState, useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { ConsequenceDialog, type ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { useWords } from "./lang";

/**
 * A remove action that asks first, listing what changes as the server works it
 * out (components.md: ConsequenceDialog). Focus starts on the safe button.
 */
export function RemoveButton({
  label,
  name,
  title,
  confirmLabel,
  pendingLabel,
  cancelLabel,
  impact,
  remove,
}: {
  label: string;
  /** The button's full name where a list repeats it, starting with the label: "End: Tomás Reyes". */
  name?: string;
  /** The question, naming who: "Take Tomás Reyes off this case?" */
  title: string;
  confirmLabel: string;
  pendingLabel: string;
  cancelLabel: string;
  impact: () => Promise<{ lines: ConsequenceLine[] | null; error: string | null }>;
  /** Returns why it was refused, or null once done. */
  remove: () => Promise<string | null>;
}) {
  const { t } = useWords();
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<ConsequenceLine[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function openDialog() {
    setLines(null);
    setError(null);
    setOpen(true);
    void impact().then(
      (r) => {
        setLines(r.lines);
        setError(r.error);
      },
      () => setError(t.shared.removing.failed),
    );
  }

  return (
    <>
      {/* A row action: the same small button as every other row action (Settings: Users "Change roles"), 44 px on a phone. */}
      <Button size="sm" className="max-sm:min-h-11" aria-label={name} onClick={openDialog}>{label}</Button>
      <ConsequenceDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        lines={lines}
        error={error}
        confirmLabel={confirmLabel}
        pendingLabel={pendingLabel}
        cancelLabel={cancelLabel}
        loadingLabel={t.shared.removing.working}
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const refused = await remove();
            if (refused) setError(refused);
            else setOpen(false);
          })
        }
      />
    </>
  );
}
