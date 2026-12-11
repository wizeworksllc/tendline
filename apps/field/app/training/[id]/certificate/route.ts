// LMS-03: the certificate for a course the person finished, shown in the
// browser. The API records the export (PLAT-03).
import { apiRaw } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { passThrough, UUID } from "@/lib/media";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response((await getWords()).t.training.notFound, { status: 404 });
  const res = await apiRaw(`/me/training/${id}/certificate`, { headers: { "content-type": "" } });
  if (res.status === 404) {
    return new Response((await getWords()).t.training.noCertificate, { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  return passThrough(res, `/training/${id}`);
}
