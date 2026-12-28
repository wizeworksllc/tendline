"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { makeListParts } from "@tendline/ui/list-parts";
import { useWords } from "./lang";
import { usePageAddress } from "./page-behind";

/** D-159: the parts of an index page (`@tendline/ui/list-parts`) with this app's router, link and language. */
const parts = makeListParts(() => {
  const router = useRouter();
  const { lang } = useWords();
  const { path, params } = usePageAddress();
  return { path, params: new URLSearchParams(params), navigate: (href) => router.replace(href, { scroll: false }), turn: (href) => router.push(href), link: Link, lang };
});
export const IndexFilters = parts.IndexFilters;
export const IndexViews = parts.IndexViews;
export const ViewMenu = parts.ViewMenu;
export const ViewButtons = parts.ViewButtons;
export const SortHead = parts.SortHead;
export const ListFoot = parts.ListFoot;
export const ListRows = parts.ListRows;
export const ListTiles = parts.ListTiles;
