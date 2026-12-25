"use client";

import { useRouter } from "next/navigation";
import { usePageAddress } from "@/components/page-behind";
import { IndexFilters as Toolbar, type IndexFilter } from "@tendline/ui/index-filters";
import { useWords } from "./lang";

export type { IndexFilter };

/** D-131: the shared index toolbar (`@tendline/ui/index-filters`) with the office app's router and words. */
export function IndexFilters(props: { path: string; title: string; filters: IndexFilter[]; exportHref?: string | null; children?: React.ReactNode; fill?: boolean }) {
  const { t } = useWords();
  const router = useRouter();
  const { params } = usePageAddress();
  return <Toolbar {...props} params={new URLSearchParams(params)} navigate={(href) => router.replace(href, { scroll: false })} words={t.shared.index} />;
}
