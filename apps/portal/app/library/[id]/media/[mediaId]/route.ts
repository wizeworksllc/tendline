// CONTENT-05: a picture or PDF in a news or library item, sent on from the API,
// which checks the reader may open the item. Never a storage link.
import { apiRaw } from "@/lib/api";

const PASS = ["content-type", "content-length", "content-disposition", "cache-control", "x-content-type-options", "content-security-policy"]; // slop-ok: response headers passed on as they are

export async function GET(req: Request, { params }: { params: Promise<{ id: string; mediaId: string }> }) {
  const { id, mediaId } = await params;
  const download = new URL(req.url).searchParams.get("download") === "1";
  const res = await apiRaw(`/portal/content/${encodeURIComponent(id)}/media/${encodeURIComponent(mediaId)}${download ? "?download=1" : ""}`);
  const headers = new Headers();
  for (const name of PASS) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(res.ok ? res.body : null, { status: res.ok ? 200 : 404, headers: res.ok ? headers : undefined });
}
