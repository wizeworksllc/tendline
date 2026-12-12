// CONTENT-05: the editor sends a picture or PDF here, and it goes on to the API
// as it arrives, with this agency's host. The API reads what the file is from
// its bytes and checks the person may write the item.
import { api } from "@/lib/api";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await api(`/content/${encodeURIComponent(id)}/media`, {
    method: "POST",
    body: req.body,
    headers: { "content-type": req.headers.get("content-type") ?? "" },
    // A streamed request body must say it is sent one way.
    duplex: "half",
  } as RequestInit);
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json" } });
}
