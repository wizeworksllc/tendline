"use client";

import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";
import { PartnerSearchBox } from "./partners-table";

type Choice = { value: string; label: string; count: number };

/**
 * VISIT-17, D-131: the row above Community partners, on the shared index toolbar. Kind is the one filter, a
 * select with its counts that starts on every kind, kept in the address. Then the search by name, city or
 * staff, which filters the list in the browser, and the Table/Cards switch.
 */
export function PartnersToolbar({ kinds, view }: { kinds: Choice[]; view: React.ReactNode }) {
  const { t } = useWords();
  return (
    <IndexFilters path="/community-partners" title={t.office.partners.filtersTitle} filters={[{ key: "kind", label: t.settings.facilities.kinds, place: "row", options: kinds }]}>
      <PartnerSearchBox />
      {view}
    </IndexFilters>
  );
}
