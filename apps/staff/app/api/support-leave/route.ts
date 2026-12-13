// TEN-10, PLAT-01 automatic logoff: the browser ends this support session when
// it went 15 minutes without use, as the "Leave" button does. The grant runs on.
import { cookies } from "next/headers";
import { apiRaw } from "@/lib/api";
import { SUPPORT_COOKIE_NAME } from "@/lib/support-cookie";

export async function POST() {
  await apiRaw("/support/leave", { method: "POST" });
  (await cookies()).delete(SUPPORT_COOKIE_NAME);
  return new Response(null, { status: 204 });
}
