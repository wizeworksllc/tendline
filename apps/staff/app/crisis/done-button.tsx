"use client";

import { useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";
import { markFollowUpDone } from "./actions";

/** CRISIS-04: marks one call's follow-up done. Done stays done, so it asks nothing more. */
export function DoneButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const { t } = useWords();
  return (
    <Button size="sm" loading={pending} onClick={() => start(() => markFollowUpDone(id))}>
      {t.office.crisis.calls.markDone}
    </Button>
  );
}
