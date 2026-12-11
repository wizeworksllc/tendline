"use client";

import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Combobox, Label } from "@wizeworks/silicaui-react";
import type { CrisisPick } from "./data";

/**
 * CRISIS-03: choose who the call is about. The call screen then opens with the
 * client's plan beside the form. Clients with a plan to open are marked.
 */
export function PickClient({ clients, current }: { clients: CrisisPick[]; current?: string }) {
  const router = useRouter();
  const labelId = useId();
  const items = useMemo(
    () =>
      clients.map((c) => ({
        value: c.id,
        label: `${c.lastName}, ${c.firstName}${c.uci ? ` · UCI ${c.uci}` : ""}${c.plan ? " · Plan" : ""}`,
      })),
    [clients],
  );
  const [client, setClient] = useState(current ?? "");
  const [pending, setPending] = useState(false);
  const open = () => {
    if (!client) return;
    setPending(true);
    router.push(`/crisis/new?client=${client}`);
  };
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        open();
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label id={labelId}>Client</Label>
        <Combobox
          items={items}
          value={items.find((i) => i.value === client) ?? null}
          onValueChange={(next) => setClient((next as { value: string } | null)?.value ?? "")}
          placeholder="Last name or UCI"
          emptyMessage="No client matches"
          aria-labelledby={labelId}
        />
      </div>
      <p className="text-secondary">The call screen opens with the client&apos;s crisis plan and H.E.L.P. card beside the form.</p>
      <div>
        <Button type="submit" color="primary" disabled={!client} loading={pending}>
          Start call log
        </Button>
      </div>
    </form>
  );
}
