// LMS-03: the certificate for a course the person finished, shown in the
// browser. The API records the export (PLAT-03).
import { apiRaw } from "@/lib/api";
import { passThrough, UUID } from "@/lib/media";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const res = await apiRaw(`/me/training/${id}/certificate`, { headers: { "content-type": "" } });
  if (res.status === 404) {
    return new Response("There is no certificate yet: the course is not finished, or it was taken back.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  return passThrough(res, `/my-training/${id}`);
}
