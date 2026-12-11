// WEB-09: the portrait upload sends its form here, so the browser can show real
// progress and cancel. The body goes on to the API as it arrives, with this
// agency's host; the API reads the type and size from the bytes.
import { revalidatePath } from "next/cache";
import { api } from "@/lib/api";

export async function PUT(req: Request, { params }: { params: Promise<{ staffId: string }> }) {
  const { staffId } = await params;
  const res = await api(`/settings/website/team/${encodeURIComponent(staffId)}/portrait`, {
    method: "PUT",
    body: req.body,
    headers: { "content-type": req.headers.get("content-type") ?? "" },
    // A streamed request body must say it is sent one way.
    duplex: "half",
  } as RequestInit);
  if (res.ok) revalidatePath("/settings/website");
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json" } });
}
