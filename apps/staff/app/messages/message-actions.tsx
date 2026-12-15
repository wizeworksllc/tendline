"use client";

import { useState, useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import type { WebsiteMessage } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { RemoveButton } from "@/components/remove-button";
import { removeMessage, setMessageDone } from "./actions";

/** WEB-16: one message's buttons: answer it, mark it done (or back), delete it. */
export function MessageActions({ message }: { message: WebsiteMessage }) {
  const { t } = useWords();
  const w = t.clients.messages;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const done = message.doneAt !== null;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {message.email && (
          <a href={`mailto:${message.email}`} className="btn btn-sm max-sm:min-h-11">{w.reply}</a>
        )}
        {message.phone && (
          <a href={`tel:${message.phone.replace(/[^\d+]/g, "")}`} className="btn btn-sm max-sm:min-h-11">{w.call}</a>
        )}
        <Button size="sm" className="max-sm:min-h-11" loading={pending} onClick={() => start(async () => setError(await setMessageDone(message.id, !done)))}>
          {done ? w.markWaiting : w.markDone}
        </Button>
        <RemoveButton
          label={t.common.remove}
          title={w.removeTitle(message.name)}
          confirmLabel={w.remove}
          pendingLabel={t.settings.removing}
          cancelLabel={w.keep}
          impact={async () => ({ lines: [{ tone: "none", result: w.deleted, detail: w.cannotUndo }], error: null })}
          remove={() => removeMessage(message.id)}
        />
      </div>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
    </div>
  );
}
