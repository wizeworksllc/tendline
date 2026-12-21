// REF-03 (D-117): the Add referral form sends its PDF along, so it comes here
// and not through a server action. The body goes on to the API as it arrives,
// with this agency's host; the API checks every field, the type and the size.
import { revalidatePath } from "next/cache";
import { api } from "@/lib/api";

export async function POST(req: Request) {
  const res = await api("/referrals", {
    method: "POST",
    body: req.body,
    headers: { "content-type": req.headers.get("content-type") ?? "" },
    // A streamed request body must say it is sent one way.
    duplex: "half",
  } as RequestInit);
  if (res.ok) revalidatePath("/referrals", "layout");
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json" } });
}
