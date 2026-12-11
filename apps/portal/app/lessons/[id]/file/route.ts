// PORTAL-04: a lesson's video or PDF. The API checks the session and that the
// lesson is open to this person; this route passes the bytes through, and
// passes the player's Range request on, which Safari needs to play a video.
import type { NextRequest } from "next/server";
import { apiRaw } from "@/lib/api";
import { passThrough, UUID } from "@/lib/media";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const range = req.headers.get("range");
  const res = await apiRaw(`/portal/lessons/${id}/file`, { headers: { "content-type": "", ...(range ? { range } : {}) } });
  return passThrough(res, "/training");
}
