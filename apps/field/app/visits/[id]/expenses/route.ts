// EXP-03: the expense form sends its fields and receipt photo here. The body
// goes on to the API as it arrives, with this agency's host; the API checks the
// type, the size and that the visit is the consultant's own.
import { api } from "@/lib/api";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await api(`/visits/${encodeURIComponent(id)}/expenses`, {
    method: "POST",
    body: req.body,
    headers: { "content-type": req.headers.get("content-type") ?? "" },
    // A streamed request body must say it is sent one way.
    duplex: "half",
  } as RequestInit);
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json" } });
}
