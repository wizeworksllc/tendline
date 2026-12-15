// TEN-06, TEN-11: the month's usage as CSV, for invoices. The API builds it,
// refuses anyone but a platform admin and logs the download in the operator
// audit log; this passes it on and never keeps it. Counts only.
import { consoleWords } from "@tendline/i18n";
import { api } from "@/lib/api";

const MONTH = /^\d{4}-\d{2}$/;

export async function GET(req: Request) {
  const month = new URL(req.url).searchParams.get("month");
  const res = await api(`/platform/usage/export${month && MONTH.test(month) ? `?month=${month}` : ""}`);
  if (!res.ok) {
    const refused = res.status === 403;
    const w = consoleWords.usage;
    return new Response(refused ? w.downloadRefused : w.downloadFailed, { status: refused ? 403 : 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") ?? "text/csv; charset=utf-8",
      "content-disposition": res.headers.get("content-disposition") ?? 'attachment; filename="usage.csv"',
      "cache-control": "private, no-store",
    },
  });
}
