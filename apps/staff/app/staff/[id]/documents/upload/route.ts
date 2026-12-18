// STAFF-05: the upload dialog sends its form here, so the browser can show real
// progress and cancel. The body goes on to the API as it arrives; the API checks
// the type, the size and who may upload.
import { revalidatePath } from "next/cache";
import { apiRaw } from "@/lib/api";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await apiRaw(`/staff/${encodeURIComponent(id)}/documents`, {
    method: "POST",
    body: req.body,
    headers: { "content-type": req.headers.get("content-type") ?? "" },
    // A streamed request body must say it is sent one way.
    duplex: "half",
  } as RequestInit);
  if (res.ok) revalidatePath(`/staff/${id}`);
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json" } });
}
