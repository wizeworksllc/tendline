import { OpenLog } from "@/components/service-logs/open-log";
import { getWords } from "@/lib/lang";

export async function generateMetadata() {
  return { title: (await getWords()).t.serviceLogs.title };
}

/** VISIT-19, D-152: one service log, beside the page it was opened from, or beside the list by its own address. */
export default async function ServiceLogPage({ params }: { params: Promise<{ id: string }> }) {
  return <OpenLog id={(await params).id} />;
}
