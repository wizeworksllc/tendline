// VISIT-06: the phone sends its offline outbox here; this server passes it to
// the API with the agency's host and the sign-in cookie, as every other request does.
// A 401 comes back as it is: the outbox keeps the changes until sign-in.
// The browser never calls the API directly.
import { apiRaw } from "@/lib/api";

export async function POST(req: Request): Promise<Response> {
  const res = await apiRaw("/sync/batch", { method: "POST", body: await req.text() });
  return new Response(await res.text(), { status: res.status, headers: { "content-type": "application/json" } });
}
