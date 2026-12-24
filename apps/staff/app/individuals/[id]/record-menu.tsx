"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@wizeworks/silicaui-react";
import { MoreMenu, type MoreItem } from "@tendline/ui/more-menu";
import type { ClientStatus, PhotoConsent } from "@tendline/contracts";
import { ConfirmButton } from "@/components/confirm-button";
import { useWords } from "@/components/lang";
import { PhotoMenu } from "@/components/photo-dialog";
import { pinClient, unpinClient } from "@/app/me-actions";
import { initialFormState } from "@/lib/form-state";
import { updateClient } from "../actions";

/**
 * D-131: the individual's rare actions, behind More, last in the header: the
 * photo (PLAT-12), the crisis plan and crisis call when they are not the
 * header's own buttons, the pin (NAV-08), and the status (CLIENT-06).
 * Discharge is last, in red, and asks first: it ends every open authorization.
 */
export function ClientRecordMenu({
  client,
  links,
  crisisPlan,
  logCall,
  canStatus,
  pin,
  photo,
}: {
  client: { id: string; name: string; status: ClientStatus };
  /** Pages the header has no room for, first in the menu: Edit, Schedule visit. */
  links: { label: string; href: string }[];
  /** Where the crisis plan opens; null when it is not in this menu. */
  crisisPlan: string | null;
  /** Where a crisis call is logged; null when it is not in this menu. */
  logCall: string | null;
  canStatus: boolean;
  /** NAV-08: null when the reader can't pin or unpin them. */
  pin: { pinned: boolean } | null;
  /** PLAT-12: null when the reader can't change the photo. */
  photo: { photoId: string | null; consent: PhotoConsent | null } | null;
}) {
  const { t } = useWords();
  const w = t.clients.dialogs;
  const r = t.clients.record;
  const router = useRouter();
  const [, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [discharging, setDischarging] = useState(false);

  const setStatus = async (status: ClientStatus) => {
    const form = new FormData();
    form.set("status", status);
    return (await updateClient(client.id, initialFormState, form)).error;
  };
  const change = (status: ClientStatus) => start(async () => setError(await setStatus(status)));
  const togglePin = (pinned: boolean) => start(async () => void (await (pinned ? unpinClient : pinClient)(client.id, initialFormState, new FormData())));

  const items: MoreItem[] = [
    ...links.map((l) => ({ label: l.label, onSelect: () => router.push(l.href) })),
    ...(crisisPlan ? [{ label: r.openCrisisPlan, onSelect: () => router.push(crisisPlan) }] : []),
    ...(logCall ? [{ label: r.logCrisisCall, onSelect: () => router.push(logCall) }] : []),
    ...(pin ? [{ label: pin.pinned ? t.shared.pin.unpin : t.shared.pin.pin, onSelect: () => togglePin(pin.pinned) }] : []),
    ...(canStatus && client.status !== "active" ? [{ label: w.makeActive, onSelect: () => change("active") }] : []),
    ...(canStatus && client.status === "active" ? [{ label: w.putOnHold, onSelect: () => change("on_hold") }] : []),
    ...(canStatus && client.status !== "discharged" ? [{ label: w.discharge, onSelect: () => setDischarging(true), danger: true }] : []),
  ];

  return (
    <>
      {photo ? <PhotoMenu whose={{ owner: "clients", id: client.id, name: client.name, ...photo }} items={items} /> : <MoreMenu label={t.common.more} items={items} />}
      {error && <Alert role="alert" color="error" variant="soft" className="basis-full">{error}</Alert>}
      <ConfirmButton
        open={discharging}
        onOpenChange={setDischarging}
        title={w.dischargeTitle(client.name)}
        lines={[
          { tone: "main", result: w.dischargeAuths, detail: w.dischargeAuthsText },
          { tone: "main", result: w.dischargeCode, detail: w.dischargeCodeText },
          { tone: "none", result: w.dischargeKept, detail: w.dischargeKeptText },
        ]}
        confirmLabel={w.dischargeSubmit}
        pendingLabel={w.discharging}
        cancelLabel={w.dischargeKeep}
        run={() => setStatus("discharged")}
      />
    </>
  );
}
