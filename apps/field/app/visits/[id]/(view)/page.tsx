import { OpenVisit } from "@/components/visit/open-visit";
import { getWords } from "@/lib/lang";

export async function generateMetadata() {
  return { title: (await getWords()).t.visit.title };
}

/** D-152, D-169: one visit in the side panel, from booked to approved. */
export default async function VisitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; changed?: string }> }) {
  const [{ id }, { tab, changed }] = await Promise.all([params, searchParams]);
  return <OpenVisit id={id} tab={tab} changed={changed === "1"} />;
}
