// BILL-07: the invoice as a PDF, shown in the browser. The API builds it from
// the stored invoice and records the export (PLAT-03); this passes it on.
import { api } from "@/lib/api";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await api(`/private-pay/invoices/${encodeURIComponent(id)}/pdf`);
  if (!res.ok) return new Response("The invoice could not be made into a PDF. Go back and try again.", { status: res.status === 404 ? 404 : 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(res.body, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": res.headers.get("content-disposition") ?? 'inline; filename="invoice.pdf"',
      "cache-control": "private, no-store",
    },
  });
}
