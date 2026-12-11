// LMS-02: a lesson's video or PDF from the person's own training. The API
// checks that the lesson is open to them; this route passes the bytes and the
// player's Range request through, which Safari needs to play a video.
import type { NextRequest } from "next/server";
import { apiRaw } from "@/lib/api";
import { staffWords } from "@tendline/i18n";
import { staffLang } from "@/lib/lang";
import { passThrough, UUID } from "@/lib/media";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response(staffWords(await staffLang()).visits.notFound, { status: 404 });
  const range = req.headers.get("range");
  const res = await apiRaw(`/me/lessons/${id}/file`, { headers: { "content-type": "", ...(range ? { range } : {}) } });
  return passThrough(res, "/my-training");
}
