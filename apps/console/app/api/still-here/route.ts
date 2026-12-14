// PLAT-01 automatic logoff: the browser says the person is still working.
// The API marks the session used, or answers 401 when it has already ended.
import { apiRaw } from "@/lib/api";

export async function POST() {
  const res = await apiRaw("/platform/still-here", { method: "POST" });
  return new Response(res.status === 204 ? null : await res.text(), { status: res.status, headers: { "content-type": "application/json" } });
}
