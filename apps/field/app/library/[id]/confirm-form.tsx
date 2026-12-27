"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useActionState, useState } from "react";
import { AlertDescription, Button, Checkbox } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";
import { ActionFooter } from "@/components/action-footer";
import { confirmItem } from "./actions";
import { guardAction } from "@tendline/ui/app-updated";

/** CONTENT-04: the screen's one action while a confirmation is owed. It keeps the dock and lines up with the article column. */
export function ConfirmFooter({ id, again }: { id: string; again: boolean }) {
  const { t } = useWords();
  const [state, send, pending] = useActionState(guardAction(confirmItem.bind(null, id)), null);
  const [read, setRead] = useState(false);
  return (
    <ActionFooter dock prose>
      {state?.error ? (
        <PageNote color="error" role="alert" className="py-2">
          <AlertDescription>{state.error}</AlertDescription>
        </PageNote>
      ) : (
        <p className="text-sm font-semibold">{t.library.confirmTitle}</p>
      )}
      {/* The 44 px row is the label's: a height on the checkbox itself would stretch the box. */}
      <div className="flex min-h-11 items-center">
        <Checkbox color="primary" checked={read} onChange={(e) => setRead(e.target.checked)}>
          {t.library.confirmTick}
        </Checkbox>
      </div>
      <form action={send} className="contents">
        <Button type="submit" color="primary" size="lg" disabled={pending || !read} className="w-full md:w-auto md:px-8">
          {pending ? t.library.confirming : again ? t.library.confirmAgain : t.library.confirmButton}
        </Button>
      </form>
    </ActionFooter>
  );
}
