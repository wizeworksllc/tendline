import type { ReactNode } from "react";
import { RecordColumns } from "@/components/record-parts";

/** D-131: a tab's page in the record's columns: the main cards, and from 64rem of page width a side column a third wide. Under that the side cards follow the main ones. */
export function RecordGrid({ side, children }: { side?: ReactNode; children: ReactNode }) {
  return <RecordColumns main={children} side={side} />;
}
