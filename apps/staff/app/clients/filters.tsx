"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useId } from "react";
import { NativeSelect, SearchInput } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";
import { useClientSearch } from "./client-search";

/**
 * Search by name or UCI, filter by Regional Center and BCBA, and sort. The
 * Regional Center, BCBA and sort live in the address, so a filtered list can be
 * shared; the search words never do, because a client's name in a URL is PHI.
 * bcbas: every BCBA, for someone who sees every client; mine: the reader is a
 * BCBA, so "My caseload" is offered. With neither, there is no BCBA picker.
 */
export function ClientFiltersBar({ centers, bcbas, mine }: { centers: { id: string; label: string }[]; bcbas: { id: string; name: string }[]; mine: boolean }) {
  const { t } = useWords();
  const w = t.clients.list;
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useClientSearch();
  const centerId = useId();
  const sortId = useId();
  const bcbaId = useId();

  const go = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.replace(next.size ? `/clients?${next}` : "/clients", { scroll: false });
  };

  return (
    <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
      <SearchInput
        aria-label={w.searchLabel}
        placeholder={w.searchLabel}
        value={q}
        onValueChange={setQ}
        className="min-w-0 flex-1 basis-full sm:w-64 sm:basis-auto"
      />
      <label htmlFor={centerId} className="sr-only">{t.clients.field.regionalCenter}</label>
      <NativeSelect id={centerId} value={params.get("rc") ?? ""} onChange={(e) => go({ rc: e.target.value })} className="min-w-0 flex-1 sm:w-auto sm:flex-none">
        <option value="">{w.allCenters}</option>
        {centers.map((c) => (
          <option key={c.id} value={c.id}>{c.label}</option>
        ))}
      </NativeSelect>
      {(mine || bcbas.length > 0) && (
        <>
          <label htmlFor={bcbaId} className="sr-only">{w.bcbaFilter}</label>
          {/* On a phone the BCBA picker takes its own row under the other two, so no choice is cut off. */}
          <NativeSelect id={bcbaId} value={params.get("bcba") ?? ""} onChange={(e) => go({ bcba: e.target.value })} className="min-w-0 basis-full max-sm:order-last sm:w-auto sm:flex-none sm:basis-auto">
            <option value="">{w.allBcbas}</option>
            {mine && <option value="me">{w.myCaseload}</option>}
            {bcbas.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </NativeSelect>
        </>
      )}
      <label htmlFor={sortId} className="sr-only">{w.sort}</label>
      <NativeSelect id={sortId} value={params.get("sort") ?? ""} onChange={(e) => go({ sort: e.target.value })} className="min-w-0 flex-1 sm:w-auto sm:flex-none">
        <option value="">{w.byName}</option>
        <option value="ending">{w.byEnd}</option>
      </NativeSelect>
    </div>
  );
}
