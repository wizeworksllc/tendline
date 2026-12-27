"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { makeListParts } from "@tendline/ui/list-parts";
import { useLang } from "./lang";

/** D-159: the parts of an index page, with the portal's router, link and language. */
const parts = makeListParts(() => {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const lang = useLang();
  return { path, params: new URLSearchParams(params), navigate: (href) => router.replace(href, { scroll: false }), turn: (href) => router.push(href), link: Link, lang };
});

export const IndexFilters = parts.IndexFilters;
export const ViewMenu = parts.ViewMenu;
export const SortHead = parts.SortHead;
export const ListRows = parts.ListRows;
