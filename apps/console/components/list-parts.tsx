"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { makeListParts } from "@tendline/ui/list-parts";

/** D-159: the parts of an index page, with the console's router and link. */
export const listParts = makeListParts(() => {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  return { path, params: new URLSearchParams(params), navigate: (href) => router.replace(href, { scroll: false }), turn: (href) => router.push(href), link: Link, lang: "en" };
});

export const IndexFilters = listParts.IndexFilters;
export const ViewMenu = listParts.ViewMenu;
export const SortHead = listParts.SortHead;
export const ListFoot = listParts.ListFoot;
export const ListRows = listParts.ListRows;
export const ListTiles = listParts.ListTiles;
