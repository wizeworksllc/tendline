"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { Label, NativeSelect } from "@wizeworks/silicaui-react";
import type { TenantRef } from "@tendline/contracts";

/** Narrows the log to one agency. The choice is in the address, so it can be shared; it starts again on page 1. */
export function TenantFilter({ tenantId, tenants }: { tenantId: string | null; tenants: TenantRef[] }) {
  const router = useRouter();
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={id} className="whitespace-nowrap">Tenant</Label>
      <NativeSelect
        id={id}
        value={tenantId ?? ""}
        onChange={(e) => router.push(e.target.value ? `/audit-log?tenant=${e.target.value}` : "/audit-log")}
        className="min-w-0 flex-1 sm:w-56 sm:flex-none"
      >
        <option value="">All tenants</option>
        {tenants.map((x) => (
          <option key={x.id} value={x.id}>{x.name}</option>
        ))}
      </NativeSelect>
    </div>
  );
}
