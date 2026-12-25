"use client";

import { createContext, use } from "react";
import { usePathname, useRouter, useSearchParams, useSelectedLayoutSegments } from "next/navigation";
import { PageBehind as Behind, usePageAddress as address } from "@tendline/ui/page-behind";

/** D-152: around the page in the root layout. The page keeps its own address while a modal or a side panel is open over it. */
export function PageBehind({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <Behind segments={useSelectedLayoutSegments()} now={usePathname()} params={useSearchParams().toString()} refresh={router.refresh}>
      {children}
    </Behind>
  );
}

/** The page's own path and query, for its filters, pager and tabs: the address may be the panel's. */
export function usePageAddress() {
  return address(usePathname(), useSearchParams());
}

const Over = createContext(false);
/** Around a modal or panel opened over another page (`app/@modal`, `app/@panel`), so closing goes back to that page as it was. */
export function OverPage({ children }: { children: React.ReactNode }) {
  return <Over value>{children}</Over>;
}
export const useOverPage = () => use(Over);
