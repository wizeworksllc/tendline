"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { NativeSelect, SearchInput } from "@wizeworks/silicaui-react";
import { STAFF_ROLES } from "@tendline/contracts";
import { useWords } from "@/components/lang";

/** Search by name or email, and filter by role. Both live in the address; any change goes back to page 1. */
export function StaffFiltersBar() {
  const { t: words, terms } = useWords();
  const t = words.visits.staff;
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
        aria-label={t.search}
        placeholder={t.search}
        value={q}
        onValueChange={setQ}
        className="min-w-0 flex-1 basis-full sm:w-64 sm:basis-auto"
      />
      <label htmlFor={roleId} className="sr-only">{t.role}</label>
      <NativeSelect id={roleId} value={params.get("role") ?? ""} onChange={(e) => go({ role: e.target.value })} className="min-w-0 flex-1 sm:w-auto sm:flex-none">
        <option value="">{t.allRoles}</option>
        {STAFF_ROLES.map((r) => (
          <option key={r} value={r}>{terms.staffRole[r]}</option>
        ))}
      </NativeSelect>
    </div>
  );
}
