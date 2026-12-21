// PORTAL-04 LMS-05: a picture in a written page. The API checks that the lesson is open to this person.
import { apiRaw } from "@/lib/api";
import { passThrough, UUID } from "@/lib/media";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; mediaId: string }> }) {
  const { id, mediaId } = await params;
  if (!UUID.test(id) || !UUID.test(mediaId)) return new Response("Not found", { status: 404 });
  return passThrough(await apiRaw(`/portal/lessons/${id}/media/${mediaId}`, { headers: { "content-type": "" } }), "/training");
}
