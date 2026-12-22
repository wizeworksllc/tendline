"use client";

import { useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { MessagesSquare } from "@tendline/ui/icons";
import { messagePerson } from "@/app/tasks/actions";
import { useWords } from "@/components/lang";
import { failedWords, withDeadline } from "@/lib/settle";

/** MSG-01: opens the one-to-one conversation with the reviewer. */
export function MessageButton({ staffId }: { staffId: string }) {
  const { t } = useWords();
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  return (
    <>
      <Button
        className="shrink-0"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setRefused(null);
          setRefused(await withDeadline(messagePerson(staffId)).catch((e: unknown) => failedWords(e, t.outbox)));
          setBusy(false);
        }}
      >
        <MessagesSquare aria-hidden />
        {t.serviceLogs.message}
      </Button>
      {refused && <span role="alert" className="w-full text-sm font-medium text-error">{refused}</span>}
    </>
  );
}
