// LMS-02: a lesson video's captions in one language, from the person's own training.
import { apiRaw } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { passThrough, UUID } from "@/lib/media";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; lang: string }> }) {
  const { id, lang } = await params;
  if (!UUID.test(id) || (lang !== "en" && lang !== "es")) return new Response((await getWords()).t.training.notFound, { status: 404 });
  return passThrough(await apiRaw(`/me/lessons/${id}/captions/${lang}`, { headers: { "content-type": "" } }), "/training");
}
