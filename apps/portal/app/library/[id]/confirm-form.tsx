"use client";
import { PageNote } from "@tendline/ui/page-note";
import { useActionState, useState } from "react";
import { AlertDescription, Button, Checkbox } from "@wizeworks/silicaui-react";
import { portalWords, type Lang } from "@tendline/i18n";
import { confirmItem } from "./actions";
import { guardAction } from "@tendline/ui/app-updated";

/** CONTENT-04: at the end of a guide the agency asked families to confirm: a tick, then Confirm. */
export function ConfirmForm({ id, again, lang }: { id: string; again: boolean; lang: Lang }) {
  const t = portalWords(lang);
  const [state, send, pending] = useActionState(guardAction(confirmItem.bind(null, id, t.notConfirmed)), null);
  const [read, setRead] = useState(false);
  return (
    <section aria-labelledby="confirm-title" className="flex max-w-prose flex-col gap-2 border-t border-base-300 pt-4 lg:border-t-0 lg:pt-0">
      <p id="confirm-title" className="font-semibold">{t.confirmTitle}</p>
      {!again && <p className="text-sm text-secondary">{t.confirmText}</p>}
      {state?.error && (
        <PageNote color="error" role="alert">
          <AlertDescription>{state.error}</AlertDescription>
        </PageNote>
      )}
      {/* The 44 px row is the label's: a height on the checkbox itself would stretch the box. */}
      <div className="flex min-h-11 items-center">
        <Checkbox color="primary" checked={read} onChange={(e) => setRead(e.target.checked)}>
          {t.confirmTick}
        </Checkbox>
      </div>
      {/* In the page, not a fixed footer: on a phone the dock holds the bottom of the screen. */}
      <form action={send}>
        <Button type="submit" color="primary" size="lg" disabled={pending || !read} className="w-full md:w-auto md:px-8">
          {pending ? t.confirming : again ? t.confirmAgain : t.confirmButton}
        </Button>
      </form>
    </section>
  );
}
