// EXP-03: opens an expense's receipt. The API checks the agency and the visit,
// audits the open and sends the bytes; this passes them on and never keeps them.
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

const PASSED = ["content-type", "content-length", "content-disposition", "cache-control", "x-content-type-options"]; // slop-ok: HTTP header names, not words for people

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await api(`/expenses/${encodeURIComponent(id)}/receipt`);
  if (!res.ok) return new Response((await getWords()).t.office.files.receipt, { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const headers = new Headers();
  for (const h of PASSED) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(res.body, { status: 200, headers });
}
