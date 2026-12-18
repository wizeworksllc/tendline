// CLIENT-07: the upload dialog sends its form here, so the browser can show
// real progress and cancel. The body goes on to the API as it arrives, with
// this agency's host; the API checks the type, the size and the client.
import { revalidatePath } from "next/cache";
import { api } from "@/lib/api";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await api(`/clients/${encodeURIComponent(id)}/documents`, {
    method: "POST",
    body: req.body,
    headers: { "content-type": req.headers.get("content-type") ?? "" },
    // A streamed request body must say it is sent one way.
    duplex: "half",
  } as RequestInit);
  if (res.ok) revalidatePath(`/individuals/${id}`, "layout");
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json" } });
}
