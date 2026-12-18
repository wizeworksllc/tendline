"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription, Button, Textarea } from "@wizeworks/silicaui-react";
import { STAFF_MESSAGE_MAX, MESSAGE_TAKE_BACK_MINUTES } from "@tendline/contracts";
import { ConfirmButton } from "@/components/confirm-button";
import { useWords } from "@/components/lang";
import { leaveGroup, sendMessage, takeBack, unreadIn } from "./actions";

/** MSG-01: the message box and Send at the foot of the conversation. Ctrl or Cmd with Enter sends too. */
export function Composer({ id }: { id: string }) {
  const w = useWords().t.chat;
  const box = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const send = () => {
    const body = box.current?.value.trim() ?? "";
    if (!body) return;
    start(async () => {
      const refused = await sendMessage(id, body);
      setError(refused);
      if (!refused && box.current) box.current.value = "";
    });
  };
  return (
    <form
      className="flex w-full flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      {error && (
        <Alert color="error" variant="soft" role="alert" className="py-2">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex items-end gap-2">
        <Textarea
          ref={box}
          aria-label={w.message}
          placeholder={w.messagePlaceholder}
          rows={2}
          maxLength={STAFF_MESSAGE_MAX.body}
          className="min-w-0 flex-1"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              send();
            }
          }}
        />
        <Button type="submit" color="primary" disabled={pending}>{pending ? w.sending : w.send}</Button>
      </div>
    </form>
  );
}

/** MSG-03: the sender's own message, within 5 minutes: asks, then takes it back for everyone. */
export function TakeBack({ id, messageId }: { id: string; messageId: string }) {
  const w = useWords().t.chat;
  return (
    <ConfirmButton
      trigger={(open) => (
        <button type="button" className="link link-hover text-xs text-secondary" onClick={open}>
          {w.takeBack}
        </button>
      )}
      title={w.takeBackTitle}
      lines={[{ tone: "main", result: w.takeBack, detail: w.takeBackText(MESSAGE_TAKE_BACK_MINUTES) }]}
      confirmLabel={w.takeBack}
      pendingLabel={w.takeBack}
      cancelLabel={w.takeBackKeep}
      run={() => takeBack(id, messageId)}
    />
  );
}

/** MSG-01: leave a group, after saying what it changes. */
export function LeaveGroup({ id }: { id: string }) {
  const w = useWords().t.chat;
  return (
    <ConfirmButton
      trigger={(open) => <Button size="sm" onClick={open}>{w.leave}</Button>}
      title={w.leaveTitle}
      lines={[{ tone: "main", result: w.leave, detail: w.leaveText }]}
      confirmLabel={w.leave}
      pendingLabel={w.leaving}
      cancelLabel={w.takeBackKeep}
      run={() => leaveGroup(id)}
    />
  );
}

/** Looks for new messages every 20 seconds while the page is in view, and shows them when some came. */
export function NewMessagesWatch({ id }: { id: string }) {
  const router = useRouter();
  useEffect(() => {
    const tick = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      if ((await unreadIn(id)) > 0) router.refresh();
    }, 20_000);
    return () => window.clearInterval(tick);
  }, [id, router]);
  return null;
}
