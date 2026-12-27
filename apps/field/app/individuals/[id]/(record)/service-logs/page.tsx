import { person } from "@/app/individuals/data";
import { RecordLogs, type Asked } from "@/components/record-lists/record-lists";
import { unitsUsed } from "@/lib/individual";
import { getWords } from "@/lib/lang";

/** VISIT-19, D-161: every service log the reader has about one individual. The coming visits are on Overview. */
export default async function PersonLogsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, { t, f }] = await Promise.all([params, searchParams, getWords()]);
  const k = await person(id);
  const [only, ...more] = k.units;
  const w = t.clients.units;
  const hours = only && !more.length ? unitsUsed(only, f) : null;
  return <RecordLogs scope={{ of: "client", id }} base={`/individuals/${id}/service-logs`} asked={asked} {...(hours ? { sub: `${w.usedOf(hours.used, hours.total)} ${w.used.toLowerCase()}` } : {})} />;
}
