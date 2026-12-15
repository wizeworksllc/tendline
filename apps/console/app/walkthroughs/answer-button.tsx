"use client";

import { useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { markWalkthroughAnswered } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";

/** MKT-07: mark a request answered once someone has written back. It can't be undone, so it asks first. */
export function AnswerButton({ id, name, agency }: { id: string; name: string; agency: string }) {
  const [said, setSaid] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-start gap-1 @xl:items-end">
      <ConfirmButton
        trigger={(open) => <Button size="sm" onClick={open} aria-label={`Mark the request from ${name} answered…`}>Mark answered…</Button>}
        title={`Mark ${name}'s request answered?`}
        lines={[
          { tone: "main", result: "It leaves the waiting count", detail: `It shows as answered by you, for everyone. Do this once someone has written back to ${agency}.` },
          { tone: "none", result: "It can't be marked waiting again", detail: "The request and its details stay here as they are." },
        ]}
        confirmLabel="Mark answered"
        pendingLabel="Marking…"
        cancelLabel="Not yet"
        run={async () => {
          const error = await markWalkthroughAnswered(id);
          setSaid(error);
          return error;
        }}
      />
      {said && <p role="alert" className="text-sm text-error">{said}</p>}
    </div>
  );
}
