// AUTH-06, D-54: the renewal request as a PDF, for staff to send through the
// Regional Center's own channel. The API builds it and records the export
// (PLAT-03); this passes it on and never keeps it.
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

const PASSED = ["content-type", "content-length", "content-disposition", "cache-control", "x-content-type-options"]; // slop-ok: HTTP header names, not words for people

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; authId: string; requestId: string }> }) {
  const { id, authId, requestId } = await params;
  const res = await api(`/clients/${encodeURIComponent(id)}/authorizations/${encodeURIComponent(authId)}/renewal-requests/${encodeURIComponent(requestId)}/file`);
  if (!res.ok) return new Response((await getWords()).t.clients.documents.gone, { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const headers = new Headers();
  for (const h of PASSED) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(res.body, { status: 200, headers });
}
