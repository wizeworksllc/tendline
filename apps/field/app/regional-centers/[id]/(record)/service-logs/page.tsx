import { centerAt } from "@/components/place-record";
import { RecordLogs, type Asked } from "@/components/record-lists/record-lists";
import { myCenter } from "@/lib/my-places";

/** VISIT-19, D-161: every service log the reader has about people at one Regional Center. */
export default async function ServiceLogsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const place = await myCenter(id);
  const { scope, base } = centerAt(place.id);
  return <RecordLogs scope={scope} base={`${base}/service-logs`} asked={asked} />;
}
