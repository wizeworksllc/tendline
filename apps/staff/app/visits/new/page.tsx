import type { Metadata } from "next";
import { visitFormWords } from "@tendline/i18n";
import { getWords } from "@/lib/lang";
import { AddVisit } from "./add-visit";

export async function generateMetadata(): Promise<Metadata> {
  return { title: visitFormWords((await getWords()).lang).add };
}

/** D-152, D-169: Add visit, over the page it was pressed on, or over the list by its own address. */
export default async function AddVisitPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <AddVisit asked={await searchParams} />;
}
