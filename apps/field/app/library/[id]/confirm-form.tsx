"use client";

import { useActionState } from "react";
import { Alert, AlertDescription, Button } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";
import { ActionFooter } from "@/components/action-footer";
import { confirmItem } from "./actions";

/** CONTENT-04: the screen's one action while a confirmation is owed. */
export function ConfirmFooter({ id, again }: { id: string; again: boolean }) {
  const { t } = useWords();
  const [state, send, pending] = useActionState(confirmItem.bind(null, id), null);
  return (
    <ActionFooter>
      {state?.error ? (
        <Alert color="error" variant="soft" role="alert" className="py-2">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      ) : (
        <p className="text-sm font-semibold">{t.library.confirmTitle}</p>
      )}
      <form action={send} className="contents">
        <Button type="submit" color="primary" size="lg" disabled={pending} className="w-full md:w-auto md:px-8">
          {pending ? t.library.confirming : again ? t.library.confirmAgain : t.library.confirmButton}
        </Button>
      </form>
    </ActionFooter>
  );
}
