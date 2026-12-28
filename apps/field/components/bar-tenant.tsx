"use client";

import { createContext, use, type ReactNode } from "react";

const Tile = createContext<ReactNode>(null);

/** The agency for every page's top bar under 1024 px, drawn once in the root layout: its tile, and its name where a tablet has room. */
export function BarTenantProvider({ tile, name, children }: { tile: ReactNode; name: string; children: ReactNode }) {
  const agency = (
    <span className="flex min-w-0 items-center gap-2">
      {tile}
      <span className="truncate font-semibold max-sm:hidden">{name}</span>
    </span>
  );
  return <Tile value={agency}>{children}</Tile>;
}

export const BarTenant = () => use(Tile);
