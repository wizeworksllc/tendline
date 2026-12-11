// LMS-03: the certificate for a course the person finished, shown in the
// browser. The API records the export (PLAT-03).
import { apiRaw } from "@/lib/api";
import { staffWords } from "@tendline/i18n";
import { staffLang } from "@/lib/lang";
import { passThrough, UUID } from "@/lib/media";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = staffWords(await staffLang()).visits;
  if (!UUID.test(id)) return new Response(t.notFound, { status: 404 });
  const res = await apiRaw(`/me/training/${id}/certificate`, { headers: { "content-type": "" } });
  if (res.status === 404) {
    return new Response(t.training.noCertificate, { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  return passThrough(res, `/my-training/${id}`);
}
