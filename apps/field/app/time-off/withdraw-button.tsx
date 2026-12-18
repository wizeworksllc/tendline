"use client";

import { useState, useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { hoursWords } from "@tendline/i18n";
import { ConsequenceDialog } from "@tendline/ui/consequence-dialog";
import { useWords } from "@/components/lang";
import { withdrawTimeOff } from "./actions";

/** PTO-01: take back a request; it says what that does first. */
export function WithdrawButton({ id, what }: { id: string; what: string }) {
  const { lang } = useWords();
  const w = hoursWords(lang).off;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <Button size="sm" className="max-sm:min-h-11" onClick={() => { setError(null); setOpen(true); }}>{w.withdraw}</Button>
      <ConsequenceDialog
        open={open}
        onOpenChange={setOpen}
        title={w.withdrawTitle}
        lines={[{ tone: "main", result: w.withdrawResult, detail: w.withdrawDetail(what) }]}
        error={error}
        confirmLabel={w.withdraw}
        pendingLabel={w.withdrawing}
        cancelLabel={w.keep}
        loadingLabel={w.withdrawing}
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const why = await withdrawTimeOff(id);
            setError(why);
            if (!why) setOpen(false);
          })
        }
      />
    </>
  );
}
