import type { ReactNode } from "react";
import { PAGE } from "@/components/app-bar";

/** A tab's page: the main cards, and from 1024 px a side column. Under that the side cards follow the main ones, two across on a tablet. */
export function RecordGrid({ side, children }: { side?: ReactNode; children: ReactNode }) {
  return (
    <main className={`${PAGE} grid grid-cols-1 content-start gap-4 pb-28 md:gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:pb-12`}>
      <div className="flex min-w-0 flex-col gap-4 md:gap-5">{children}</div>
      {side && <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 md:gap-5 lg:grid-cols-1">{side}</div>}
    </main>
  );
}
