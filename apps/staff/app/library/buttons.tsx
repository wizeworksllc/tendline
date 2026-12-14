"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@wizeworks/silicaui-react";
import { ChevronDown, CircleCheck, Send } from "@tendline/ui/icons";
import { ConfirmButton } from "@/components/confirm-button";
import { useWords } from "@/components/lang";
import { archiveContent, confirmContent, remindContent } from "./actions";

/** CONTENT-04: "I've read it". The API records the version read and writes it to the audit log. */
export function ConfirmReadButton({ id, again }: { id: string; again: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const w = useWords().t.office.library.buttons;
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
        {pending ? w.confirming : again ? w.confirmNew : w.confirm}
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
  const { t } = useWords();
  const w = t.office.library.buttons;
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button onClick={open} disabled={!waiting}>
          <Send aria-hidden />
          {w.remind(waiting)}
        </Button>
      )}
      title={w.remindTitle}
      lines={[
        { tone: "main", result: w.notice(waiting), detail: w.noticeText },
        { tone: "resolve", result: w.once, detail: w.onceText },
      ]}
      confirmLabel={w.send}
      pendingLabel={w.sending}
      cancelLabel={t.common.cancel}
      run={async () => {
        const done = await remindContent(id);
        if (!done.ok) return done.error;
        router.refresh();
        return null;
      }}
    />
  );
}

/**
 * The item's More menu. "Take down…" is its one item for now: it is destructive, so it sits
 * in a menu, in red, and asks first. The item leaves Today, the portal and the website, and
 * stays in the list for the record.
 */
export function MoreMenu({ id }: { id: string }) {
  const router = useRouter();
  const lib = useWords().t.office.library;
  const w = lib.buttons;
  return (
    <ConfirmButton
      trigger={(open) => (
        <DropdownMenu>
          <DropdownMenuTrigger>
            <Button size="sm">
              {lib.item.more}
              <ChevronDown aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem className="text-error" onClick={open}>
              {w.takeDownMenu}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      title={w.takeDownTitle}
      lines={[
        { tone: "main", result: w.nobody, detail: w.nobodyText },
        { tone: "none", result: w.record, detail: w.recordText },
      ]}
      confirmLabel={w.takeDown}
      pendingLabel={w.takingDown}
      cancelLabel={w.keep}
      run={async () => {
        const done = await archiveContent(id);
        if (!done.ok) return done.error;
        router.refresh();
        return null;
      }}
    />
  );
}
