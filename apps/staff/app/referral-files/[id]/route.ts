// REF-01: opens a file sent with a referral. The API checks the agency, audits
// the open and sends the bytes; this passes them on and never keeps them.
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

const PASSED = ["content-type", "content-length", "content-disposition", "cache-control", "x-content-type-options"]; // slop-ok: HTTP header names, not words for people

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const download = new URL(req.url).searchParams.get("download") === "1";
  const res = await api(`/referral-files/${encodeURIComponent(id)}${download ? "?download=1" : ""}`);
  if (!res.ok) return new Response((await getWords()).t.clients.documents.fileGone, { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const headers = new Headers();
  for (const h of PASSED) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(res.body, { status: 200, headers });
}
