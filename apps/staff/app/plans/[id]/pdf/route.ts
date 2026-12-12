// CLIENT-02: one plan version as a PDF, shown in the browser. The API builds it
// in the reader's language from the stored plan and records the export
// (PLAT-03); this passes it on and never keeps it.
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

const PASSED = ["content-type", "content-length", "content-disposition", "cache-control", "x-content-type-options"]; // slop-ok: HTTP header names, not words for people

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { lang, t } = await getWords();
  const download = new URL(req.url).searchParams.get("download") === "1" ? "&download=1" : "";
  const res = await api(`/plans/${encodeURIComponent(id)}/pdf?lang=${lang}${download}`);
  if (!res.ok) return new Response(t.clients.plans.noPdf, { status: res.status === 404 ? 404 : 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  const headers = new Headers();
  for (const h of PASSED) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(res.body, { status: 200, headers });
}
