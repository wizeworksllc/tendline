// PORTAL-02: a plan the family can see, as a PDF in their language. The API
// checks the session and that the plan is theirs; this passes the PDF through,
// so the sign-in cookie stays on the agency's portal address.
import type { NextRequest } from "next/server";
import { apiRaw } from "@/lib/api";
import { passThrough, UUID } from "@/lib/media";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const lang = req.nextUrl.searchParams.get("lang") === "es" ? "es" : "en";
  return passThrough(await apiRaw(`/portal/plans/${id}/pdf?lang=${lang}&download=1`, { headers: { "content-type": "" } }), `/plans/${id}`);
}
