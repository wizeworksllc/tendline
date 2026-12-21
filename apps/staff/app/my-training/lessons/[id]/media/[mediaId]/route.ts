// LMS-02 LMS-05: a picture in a written page. The API checks that the lesson is open to this person.
import { staffWords } from "@tendline/i18n";
import { apiRaw } from "@/lib/api";
import { staffLang } from "@/lib/lang";
import { passThrough, UUID } from "@/lib/media";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; mediaId: string }> }) {
  const { id, mediaId } = await params;
  if (!UUID.test(id) || !UUID.test(mediaId)) return new Response(staffWords(await staffLang()).visits.notFound, { status: 404 });
  return passThrough(await apiRaw(`/me/lessons/${id}/media/${mediaId}`, { headers: { "content-type": "" } }), "/my-training");
}
