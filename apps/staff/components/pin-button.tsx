"use client";

import { useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { Pin, PinOff } from "@tendline/ui/icons";
import { pinClient, unpinClient } from "@/app/me-actions";
import { initialFormState } from "@/lib/form-state";
import { useWords } from "./lang";

/** NAV-08: pins a client to the person's sidebar, or takes the pin off. */
export function PinButton({ clientId, pinned, size }: { clientId: string; pinned: boolean; size?: "sm" }) {
  const { t } = useWords();
  const [pending, start] = useTransition();
  const toggle = () => start(async () => void (await (pinned ? unpinClient : pinClient)(clientId, initialFormState, new FormData())));
  return (
    <Button size={size} loading={pending} onClick={toggle} aria-pressed={pinned}>
      {pinned ? <PinOff aria-hidden /> : <Pin aria-hidden />}
      {pinned ? t.shared.pin.unpin : t.shared.pin.pin}
    </Button>
  );
}
