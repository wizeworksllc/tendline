"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { NativeSelect, SearchInput } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";

/** STAFF-07: search by name, title or email, and filter by region. Both live in the address. */
export function DirectoryFilters({ regions }: { regions: string[] }) {
  const { t } = useWords();
  const w = t.people.directory;
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const regionId = useId();

  const go = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.replace(next.size ? `/directory?${next}` : "/directory", { scroll: false });
  };

  useEffect(() => {
    if (q.trim() === (params.get("q") ?? "")) return;
    const timer = setTimeout(() => go({ q: q.trim() }), 300);
    return () => clearTimeout(timer);
  });

  return (
    <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
      <SearchInput aria-label={w.search} placeholder={w.search} value={q} onValueChange={setQ} className="min-w-0 flex-1 basis-full sm:w-72 sm:basis-auto" />
      {regions.length > 1 && (
        <>
          <label htmlFor={regionId} className="sr-only">{w.region}</label>
          <NativeSelect id={regionId} value={params.get("region") ?? ""} onChange={(e) => go({ region: e.target.value })} className="min-w-0 flex-1 sm:w-auto sm:flex-none">
            <option value="">{w.allRegions}</option>
            {regions.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </NativeSelect>
        </>
      )}
    </div>
  );
}
