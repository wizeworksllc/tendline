// TEN-10, PLAT-01 automatic logoff: the browser ends this support session when
// it went 15 minutes without use, as the "Leave" button does. The grant runs on.
import { cookies } from "next/headers";
import { IDLE_HEADER } from "@tendline/contracts";
import { apiRaw } from "@/lib/api";
import { SUPPORT_COOKIE_NAME } from "@/lib/support-cookie";

export async function POST(req: Request) {
  const idle = req.headers.get(IDLE_HEADER);
  await apiRaw("/support/leave", { method: "POST", headers: idle ? { [IDLE_HEADER]: idle } : {} });
  (await cookies()).delete(SUPPORT_COOKIE_NAME);
  return new Response(null, { status: 204 });
}
