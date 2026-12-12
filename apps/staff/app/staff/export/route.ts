// STAFF-01: the staff list as a spreadsheet, with the filters on screen. The
// API builds it (staff details only, never a client) and records the export
// (PLAT-03); this passes it on and never keeps it.
import { STAFF_EXPORT_QUERY } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { api } from "@/lib/api";
import { staffLang } from "@/lib/lang";

export async function GET(req: Request) {
  const asked = new URL(req.url).searchParams;
  const params = new URLSearchParams(STAFF_EXPORT_QUERY.flatMap((k) => (asked.get(k) ? [[k, asked.get(k)!]] : [])));
  const res = await api(`/staff/export${params.size ? `?${params}` : ""}`);
  if (!res.ok) return new Response(staffWords(await staffLang()).visits.staff.exportFailed, { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") ?? "text/csv; charset=utf-8",
      "content-disposition": res.headers.get("content-disposition") ?? 'attachment; filename="staff.csv"',
      "cache-control": "private, no-store",
    },
  });
}
