"use client";

import { useRouter } from "next/navigation";
import { usePageAddress } from "@/components/page-behind";
import { useId } from "react";
import { NativeSelect } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";

/**
 * VISIT-01: whose region's visits show. A region is the region the consultant
 * works in. It lives in the address (?region=) beside the other filters, so a
 * view can be shared; changing it keeps the day or week shown. Nothing shows
 * while no staff member has a region.
 */
export function RegionFilter({ regions }: { regions: string[] }) {
  const { t } = useWords();
  const router = useRouter();
  const { path, params } = usePageAddress();
  const id = useId();
  if (!regions.length) return null;

  const choose = (region: string) => {
    const next = new URLSearchParams(params);
    if (region) next.set("region", region);
    else next.delete("region");
    router.replace(next.size ? `${path}?${next}` : path, { scroll: false });
  };

  return (
    <>
      <label htmlFor={id} className="sr-only">{t.visits.visits.region}</label>
      <NativeSelect
        id={id}
        value={params.get("region") ?? ""}
        onChange={(e) => choose(e.target.value)}
        className="basis-full sm:basis-auto sm:w-auto"
      >
        <option value="">{t.visits.visits.allRegions}</option>
        {regions.map((r) => (
          <option key={r} value={r}>{r}</option>
        ))}
      </NativeSelect>
    </>
  );
}
