"use client";

import { useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { Pin, PinOff } from "@tendline/ui/icons";
import { MoreMenu } from "@tendline/ui/more-menu";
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

/**
 * D-65: on a client's header the pin is a quiet preference, so it sits in the
 * More menu and keeps the header to three buttons.
 */
export function ClientMoreMenu({ clientId, pinned }: { clientId: string; pinned: boolean }) {
  const { t } = useWords();
  const [, start] = useTransition();
  const toggle = () => start(async () => void (await (pinned ? unpinClient : pinClient)(clientId, initialFormState, new FormData())));
  return <MoreMenu label={t.common.more} items={[{ label: pinned ? t.shared.pin.unpin : t.shared.pin.pin, onSelect: toggle }]} />;
}
