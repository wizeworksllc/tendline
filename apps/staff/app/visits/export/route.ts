// VISIT-01, PAY: the List view's period as a spreadsheet. The API builds it and
// records the export (PLAT-03); this passes it on and never keeps it.
import { api } from "@/lib/api";

export async function GET(req: Request) {
  const query = new URL(req.url).search;
  const res = await api(`/visits/export${query}`);
  if (!res.ok) return new Response("The export could not be made. Go back and choose a period of 92 days or fewer.", { status: res.status === 400 ? 400 : 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") ?? "text/csv; charset=utf-8",
      "content-disposition": res.headers.get("content-disposition") ?? 'attachment; filename="visits.csv"',
      "cache-control": "private, no-store",
    },
  });
}
