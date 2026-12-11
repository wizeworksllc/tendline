"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { NativeSelect, SearchInput } from "@wizeworks/silicaui-react";
import { STAFF_ROLES } from "@tendline/contracts";
import { words } from "@/lib/words";

/** Search by name or email, and filter by role. Both live in the address; any change goes back to page 1. */
export function StaffFiltersBar() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const roleId = useId();

  const go = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.replace(next.size ? `/staff?${next}` : "/staff", { scroll: false });
  };

  useEffect(() => {
    if (q.trim() === (params.get("q") ?? "")) return;
    const t = setTimeout(() => go({ q: q.trim() }), 300);
    return () => clearTimeout(t);
  });

  return (
    <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
      <SearchInput
        aria-label="Search by name or email"
        placeholder="Search by name or email"
        value={q}
        onValueChange={setQ}
        className="min-w-0 flex-1 basis-full sm:w-64 sm:basis-auto"
      />
      <label htmlFor={roleId} className="sr-only">Role</label>
      <NativeSelect id={roleId} value={params.get("role") ?? ""} onChange={(e) => go({ role: e.target.value })} className="min-w-0 flex-1 sm:w-auto sm:flex-none">
        <option value="">All roles</option>
        {STAFF_ROLES.map((r) => (
          <option key={r} value={r}>{words.staffRole[r]}</option>
        ))}
      </NativeSelect>
    </div>
  );
}
