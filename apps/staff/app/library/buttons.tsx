"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription, Button } from "@wizeworks/silicaui-react";
import { Archive, CircleCheck, Send } from "@tendline/ui/icons";
import { ConfirmButton } from "@/components/confirm-button";
import { archiveContent, confirmContent, remindContent } from "./actions";

/** CONTENT-04: "I've read it". The API records the version read and writes it to the audit log. */
export function ConfirmReadButton({ id, again }: { id: string; again: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div className="flex flex-col gap-2">
      <Button
        color="primary"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const done = await confirmContent(id);
            if (!done.ok) setError(done.error);
            else router.refresh();
          })
        }
      >
        <CircleCheck aria-hidden />
        {pending ? "Confirming…" : again ? "Confirm the new version" : "Confirm"}
      </Button>
      {error && (
        <Alert color="error" variant="soft" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}

/** One reminder per item. The notice says only that an item needs them; it names nothing. */
export function RemindButton({ id, waiting }: { id: string; waiting: number }) {
  const router = useRouter();
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button onClick={open} disabled={!waiting}>
          <Send aria-hidden />
          {`Remind the ${waiting} who haven't`}
        </Button>
      )}
      title="Send the reminder?"
      lines={[
        { tone: "main", result: `${waiting} ${waiting === 1 ? "person gets" : "people get"} a notice`, detail: "It says an item in News and library needs their confirmation, and opens it." },
        { tone: "resolve", result: "One reminder per item", detail: "You can't send another one for this item." },
      ]}
      confirmLabel="Send reminder"
      pendingLabel="Sending…"
      cancelLabel="Cancel"
      run={async () => {
        const done = await remindContent(id);
        if (!done.ok) return done.error;
        router.refresh();
        return null;
      }}
    />
  );
}

/** Take an item down: it leaves Today, the portal and the website, and stays in the list for the record. */
export function TakeDownButton({ id }: { id: string }) {
  const router = useRouter();
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button onClick={open} variant="ghost" color="error">
          <Archive aria-hidden />
          Take down
        </Button>
      )}
      title="Take this item down?"
      lines={[
        { tone: "main", result: "Nobody sees it any more", detail: "It leaves Today, News and library, the portal and the website." },
        { tone: "none", result: "Its record stays", detail: "Versions and confirmations are kept. It shows in the list as taken down." },
      ]}
      confirmLabel="Take down"
      pendingLabel="Taking down…"
      cancelLabel="Keep it"
      run={async () => {
        const done = await archiveContent(id);
        if (!done.ok) return done.error;
        router.refresh();
        return null;
      }}
    />
  );
}
