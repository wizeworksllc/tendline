"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { NativeSelect } from "@wizeworks/silicaui-react";
import { clientName } from "@/lib/format";

/**
 * Narrow a list to one individual (Session notes' Approved, Incidents). The
 * address keeps the choice: `hrefs` holds the list's address for each choice,
 * "" for everyone, so the page decides what else the address keeps.
 */
export function ClientFilter({ label, everyone, clients, value, hrefs }: {
  label: string;
  everyone: string;
  clients: { id: string; firstName: string; lastName: string }[];
  value: string | null;
  hrefs: Record<string, string>;
}) {
  const router = useRouter();
  const id = useId();
  if (clients.length < 2 && !value) return null;
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="shrink-0 font-semibold">{label}</label>
      <NativeSelect id={id} value={value ?? ""} onChange={(e) => router.push(hrefs[e.target.value] ?? hrefs[""]!)} className="w-full sm:w-64">
        <option value="">{everyone}</option>
        {clients.map((c) => <option key={c.id} value={c.id}>{clientName(c)}</option>)}
      </NativeSelect>
    </div>
  );
}
