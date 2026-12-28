// VISIT-01, PAY: the List as the filters leave it, as a spreadsheet. The API builds it and
// records the export (PLAT-03); this passes it on and never keeps it.
import { staffWords } from "@tendline/i18n";
import { api } from "@/lib/api";
import { staffLang } from "@/lib/lang";

export async function GET(req: Request) {
  const query = new URL(req.url).search;
  const res = await api(`/visits/list/export${query}`);
  if (!res.ok) return new Response(staffWords(await staffLang()).visits.visits.exportFailed, { status: res.status === 400 ? 400 : 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") ?? "text/csv; charset=utf-8",
      "content-disposition": res.headers.get("content-disposition") ?? 'attachment; filename="visits.csv"',
      "cache-control": "private, no-store",
    },
  });
}
