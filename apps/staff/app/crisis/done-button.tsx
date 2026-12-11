"use client";

import { useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { markFollowUpDone } from "./actions";

/** CRISIS-04: marks one call's follow-up done. Done stays done, so it asks nothing more. */
export function DoneButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <Button size="sm" loading={pending} onClick={() => start(() => markFollowUpDone(id))}>
      Mark done
    </Button>
  );
}
