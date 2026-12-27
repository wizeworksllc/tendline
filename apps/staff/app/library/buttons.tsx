"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertDescription, Button } from "@wizeworks/silicaui-react";
import { CircleCheck, Send } from "@tendline/ui/icons";
import { MoreMenu } from "@tendline/ui/more-menu";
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
        <PageNote color="error" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </PageNote>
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
          {w.remind}
        </Button>
      )}
      title={w.remindTitle}
      lines={[
        { tone: "main", result: w.notice(waiting), detail: w.noticeText },
        { tone: "resolve", result: w.once, detail: w.onceText },
      ]}
      confirmLabel={w.send}
      pendingLabel={w.sending}
      cancelLabel={w.notYet}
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
 * The item's More menu (layout.md, Header actions): "Take down…" is destructive, so it sits
 * in the shared menu, in red, and asks first. The item leaves Today, the portal and the
 * website, and stays in the list for the record.
 */
export function ItemMoreMenu({ id }: { id: string }) {
  const router = useRouter();
  const { t } = useWords();
  const w = t.office.library.buttons;
  return (
    <ConfirmButton
      trigger={(open) => <MoreMenu label={t.common.more} items={[{ label: w.takeDownMenu, onSelect: open, danger: true }]} />}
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
