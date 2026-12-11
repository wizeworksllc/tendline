// PAY-01: an exported period's file for the payroll system. The API builds it
// and records the download (PLAT-03); this passes it on and never keeps it.
import { api } from "@/lib/api";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await api(`/payroll/${encodeURIComponent(id)}/file`);
  if (!res.ok) return new Response("The file could not be made. Export the pay period first, then download it.", { status: res.status === 400 ? 400 : 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") ?? "text/csv; charset=utf-8",
      "content-disposition": res.headers.get("content-disposition") ?? 'attachment; filename="payroll.csv"',
      "cache-control": "private, no-store",
    },
  });
}
