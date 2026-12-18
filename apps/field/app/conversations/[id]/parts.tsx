"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription, Button, Field, FieldControl, FieldLabel, Textarea } from "@wizeworks/silicaui-react";
import { STAFF_MESSAGE_MAX, MESSAGE_TAKE_BACK_MINUTES } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { ConsequenceDialog } from "@tendline/ui/consequence-dialog";
import { ActionFooter } from "@/components/action-footer";
import { useWords } from "@/components/lang";
import { leaveGroup, sendMessage, takeBack, unreadIn } from "../actions";

/** MSG-01: the message box and Send, above the dock. The box empties once the message is sent. */
export function Composer({ id }: { id: string }) {
  const w = useWords().t.chat;
  const form = useRef<HTMLFormElement>(null);
  const sendAndClear = async (prev: { error: string } | null, data: FormData) => {
    const out = await sendMessage(id, prev, data);
    if (!out) form.current?.reset();
    return out;
  };
  const [state, send, pending] = useActionState(guardAction(sendAndClear), null);
  return (
    <form ref={form} action={send}>
      <ActionFooter dock>
        {state?.error && (
          <Alert color="error" variant="soft" role="alert" className="py-2">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
        <Field className="w-full md:flex-1">
          <FieldLabel className="sr-only">{w.message}</FieldLabel>
          <FieldControl render={<Textarea rows={2} maxLength={STAFF_MESSAGE_MAX.body} placeholder={w.messagePlaceholder} />} name="body" required />
        </Field>
        <Button type="submit" color="primary" size="lg" disabled={pending} className="w-full md:w-auto md:px-8">
          {pending ? w.sending : w.send}
        </Button>
      </ActionFooter>
    </form>
  );
}

/** MSG-03: the sender's own message, within 5 minutes: asks, then takes it back for everyone. */
export function TakeBack({ id, messageId }: { id: string; messageId: string }) {
  const w = useWords().t.chat;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" className="link link-hover text-xs text-secondary" onClick={() => setOpen(true)}>
        {w.takeBack}
      </button>
      <ConsequenceDialog
        open={open}
        onOpenChange={setOpen}
        title={w.takeBackTitle}
        lines={[{ tone: "main", result: w.takeBack, detail: w.takeBackText(MESSAGE_TAKE_BACK_MINUTES) }]}
        error={error}
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const refused = await takeBack(id, messageId);
            if (refused) setError(refused);
            else setOpen(false);
          })
        }
        confirmLabel={w.takeBack}
        pendingLabel={w.takeBack}
        cancelLabel={w.takeBackKeep}
        loadingLabel=""
      />
    </>
  );
}

/** MSG-01: leave a group, after saying what it changes. */
export function LeaveGroup({ id }: { id: string }) {
  const w = useWords().t.chat;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>{w.leave}</Button>
      <ConsequenceDialog
        open={open}
        onOpenChange={setOpen}
        title={w.leaveTitle}
        lines={[{ tone: "main", result: w.leave, detail: w.leaveText }]}
        error={error}
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const refused = await leaveGroup(id);
            if (refused) setError(refused);
          })
        }
        confirmLabel={w.leave}
        pendingLabel={w.leaving}
        cancelLabel={w.takeBackKeep}
        loadingLabel=""
      />
    </>
  );
}

/** Looks for new messages every 20 seconds while the screen is in view, and shows them when some came. */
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
