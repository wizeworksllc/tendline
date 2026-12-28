import type { Metadata } from "next";
import { getWords } from "@/lib/lang";
import { OpenVisit } from "../open-visit";

// The tab title stays generic: the client's name is PHI and browser history keeps titles.
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.visits.record.title };
}

/** D-152: one visit, beside the page it was opened from, or beside the list by its own address. */
export default async function VisitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> }) {
  const [{ id }, { view }] = await Promise.all([params, searchParams]);
  return <OpenVisit id={id} view={view} />;
}
