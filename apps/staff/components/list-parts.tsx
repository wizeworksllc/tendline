"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { makeListParts } from "@tendline/ui/list-parts";
import { useWords } from "./lang";
import { usePageAddress } from "./page-behind";

/** D-159: the parts of an index page (`@tendline/ui/list-parts`) with this app's router, link and language. */
export const listParts = makeListParts(() => {
  const router = useRouter();
  const { lang } = useWords();
  const { path, params } = usePageAddress();
  return { path, params: new URLSearchParams(params), navigate: (href) => router.replace(href, { scroll: false }), turn: (href) => router.push(href), link: Link, lang };
});
export const IndexFilters = listParts.IndexFilters;
export const IndexViews = listParts.IndexViews;
export const ViewMenu = listParts.ViewMenu;
export const ViewButtons = listParts.ViewButtons;
export const SortHead = listParts.SortHead;
export const ListFoot = listParts.ListFoot;
export const ListRows = listParts.ListRows;
export const ListTiles = listParts.ListTiles;
