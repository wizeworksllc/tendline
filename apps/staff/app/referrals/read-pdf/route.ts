// REF-08 (AI pack): the Add referral dialog sends the PDF here, so the browser
// can show real progress. The body goes on to the API as it arrives, with this
// agency's host; the API checks the type and size, reads it and keeps nothing.
import { api } from "@/lib/api";

export async function POST(req: Request) {
  const res = await api("/ai/referral-extract", {
    method: "POST",
    body: req.body,
    headers: { "content-type": req.headers.get("content-type") ?? "" },
    // A streamed request body must say it is sent one way.
    duplex: "half",
  } as RequestInit);
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json" } });
}
