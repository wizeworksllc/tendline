"use client";

import { useState, useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { useToast } from "@tendline/ui/alerts";
import { Check } from "@tendline/ui/icons";
import { PageNote } from "@tendline/ui/page-note";
import { useWords } from "@/components/lang";
import { RemoveButton } from "@/components/remove-button";
import { useClosePanel } from "@/components/view-panel";
import { removeMessage, setMessageDone } from "./actions";

/** WEB-16: mark the message done, which closes it, or put it back with the waiting ones. */
export function DoneButton({ id, done }: { id: string; done: boolean }) {
  const w = useWords().t.clients.messages;
  const { add } = useToast();
  const close = useClosePanel("/messages");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button
        {...(done ? {} : { color: "primary" as const })}
        loading={pending}
        onClick={() =>
          start(async () => {
            const refused = await setMessageDone(id, !done);
            setError(refused);
            if (refused) return;
            add({ title: done ? w.markedWaiting : w.markedDone, type: "success" });
            if (!done) close();
          })
        }
      >
        {!done && <Check aria-hidden />}
        {done ? w.markWaiting : w.markDone}
      </Button>
      {error && <PageNote role="alert" color="error" className="basis-full">{error}</PageNote>}
    </>
  );
}

/** WEB-16: delete the message, asking first. */
export function RemoveMessage({ id, name }: { id: string; name: string }) {
  const { t } = useWords();
  const w = t.clients.messages;
  const { add } = useToast();
  const close = useClosePanel("/messages");
  return (
    <RemoveButton
      foot
      label={w.remove}
      title={w.removeTitle(name)}
      confirmLabel={w.remove}
      pendingLabel={t.settings.removing}
      cancelLabel={w.keep}
      impact={async () => ({ lines: [{ tone: "none", result: w.deleted, detail: w.cannotUndo }], error: null })}
      remove={async () => {
        const refused = await removeMessage(id);
        if (!refused) {
          add({ title: w.removed, type: "success" });
          close();
        }
        return refused;
      }}
    />
  );
}
