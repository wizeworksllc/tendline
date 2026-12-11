// LMS-03: the certificate for a finished course. The API checks the session
// and that the course is theirs and finished; this passes the PDF through, so
// the sign-in cookie stays on the agency's portal address.
import type { NextRequest } from "next/server";
import { apiRaw } from "@/lib/api";
import { passThrough, UUID } from "@/lib/media";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const lang = req.nextUrl.searchParams.get("lang") === "es" ? "es" : "en";
  return passThrough(await apiRaw(`/portal/training/${id}/certificate?lang=${lang}`, { headers: { "content-type": "" } }), `/training/${id}`);
}
