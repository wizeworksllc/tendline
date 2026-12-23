"use client";

import { useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { Pin, PinOff } from "@tendline/ui/icons";
import { MoreMenu } from "@tendline/ui/more-menu";
import { pinClient, unpinClient } from "@/app/me-actions";
import { initialFormState } from "@/lib/form-state";
import type { PhotoConsent } from "@tendline/contracts";
import { useWords } from "./lang";
import { PhotoMenu } from "./photo-dialog";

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
 * More menu and keeps the header to three buttons. PLAT-12: so does the
 * client's photo, for those who edit the client.
 */
export function ClientMoreMenu({ clientId, pinned, canPin, photo }: { clientId: string; pinned: boolean; canPin: boolean; photo: { name: string; photoId: string | null; consent: PhotoConsent | null } | null }) {
  const { t } = useWords();
  const [, start] = useTransition();
  const toggle = () => start(async () => void (await (pinned ? unpinClient : pinClient)(clientId, initialFormState, new FormData())));
  const items = canPin ? [{ label: pinned ? t.shared.pin.unpin : t.shared.pin.pin, onSelect: toggle }] : [];
  if (photo) return <PhotoMenu whose={{ owner: "clients", id: clientId, ...photo }} items={items} />;
  return <MoreMenu label={t.common.more} items={items} />;
}
