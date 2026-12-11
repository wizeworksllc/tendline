// BILL-08: a center's worksheet for a month as Excel or PDF. The API builds it
// and records the download as an export (PLAT-03); this passes it on and never
// keeps it. Only the month and format are passed: never a client detail.
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

export async function GET(req: Request, { params }: { params: Promise<{ centerId: string }> }) {
  const { centerId } = await params;
  const from = new URL(req.url).searchParams;
  const query = new URLSearchParams();
  const month = from.get("month");
  if (month && /^\d{4}-\d{2}$/.test(month)) query.set("month", month);
  query.set("format", from.get("format") === "pdf" ? "pdf" : "xlsx");
  const res = await api(`/billing/${encodeURIComponent(centerId)}/file?${query}`);
  if (!res.ok) return new Response((await getWords()).t.office.files.worksheet, { status: res.status === 404 ? 404 : 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") ?? "application/octet-stream",
      "content-disposition": res.headers.get("content-disposition") ?? "attachment",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
