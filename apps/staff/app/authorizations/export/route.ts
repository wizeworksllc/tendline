// AUTH-08: the list as a spreadsheet, with the filters on screen. The API builds it in the reader's own view and
// records the export (PLAT-03); this passes it on and never keeps it. Words typed are never in this address.
import { AUTHORIZATION_LIST_QUERY } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { api } from "@/lib/api";
import { staffLang } from "@/lib/lang";

export async function GET(req: Request) {
  const asked = new URL(req.url).searchParams;
  const params = new URLSearchParams(AUTHORIZATION_LIST_QUERY.flatMap((k) => (asked.get(k) ? [[k, asked.get(k)!]] : [])));
  const res = await api(`/authorizations/export${params.size ? `?${params}` : ""}`);
  if (!res.ok) return new Response(staffWords(await staffLang()).authorizations.exportFailed, { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") ?? "text/csv; charset=utf-8",
      "content-disposition": res.headers.get("content-disposition") ?? 'attachment; filename="authorizations.csv"',
      "cache-control": "private, no-store",
    },
  });
}
