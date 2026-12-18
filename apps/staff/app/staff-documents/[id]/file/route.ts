// STAFF-05: opens a file on a staff record, for the office or the person it
// belongs to. The API checks who may open it, audits the open and sends the
// bytes; this passes them on and never keeps them.
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

const PASSED = ["content-type", "content-length", "content-disposition", "cache-control", "x-content-type-options"]; // slop-ok: HTTP header names, not words for people

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const download = new URL(req.url).searchParams.get("download") === "1";
  const res = await api(`/staff-documents/${encodeURIComponent(id)}/file${download ? "?download=1" : ""}`);
  if (!res.ok) return new Response((await getWords()).t.people.documents.gone, { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const headers = new Headers();
  for (const h of PASSED) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(res.body, { status: 200, headers });
}
