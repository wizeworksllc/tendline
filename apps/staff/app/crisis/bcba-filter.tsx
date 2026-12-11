"use client";

import { useId } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { NativeSelect } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";

/** CRISIS-05: one BCBA's clients only. The choice lives in the address, so a BCBA can keep the link. */
export function BcbaFilter({ bcbas }: { bcbas: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const id = useId();
  const { t } = useWords();
  return (
    <>
      <label htmlFor={id} className="sr-only">BCBA</label>
      <NativeSelect
        id={id}
        value={params.get("bcba") ?? ""}
        onChange={(e) => {
          const next = new URLSearchParams(params);
          if (e.target.value) next.set("bcba", e.target.value);
          else next.delete("bcba");
          next.delete("page");
          router.push(next.size ? `${pathname}?${next}` : pathname);
        }}
        className="w-auto"
      >
        <option value="">{t.office.crisis.calls.allBcbas}</option>
        {bcbas.map((b) => (
          <option key={b.id} value={b.id}>{b.name}</option>
        ))}
      </NativeSelect>
    </>
  );
}
